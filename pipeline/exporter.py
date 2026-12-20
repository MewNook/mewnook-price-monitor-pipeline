"""Clean multi-format exporter (UTF-8-SIG CSV, Styled Excel XLSX, Dashboard JSON).

Guarantees:
- CSV uses `utf-8-sig` (UTF-8 with BOM) so Windows Excel opens Thai cleanly
- XLSX sets explicit `@` Text format on `sku` and `supplier_code` (leading 0 preserved)
- Dashboard JSON syncs directly into `dashboard/public/data/monitor_snapshot.json`
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Dict, List

import pandas as pd
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side


def export_clean_csv(rows: List[Dict], csv_path: str) -> str:
    os.makedirs(os.path.dirname(csv_path) or ".", exist_ok=True)
    df = pd.DataFrame(rows)
    # Explicit string casting keeps leading zeros intact
    for col in ("sku", "supplier_code"):
        if col in df.columns:
            df[col] = df[col].astype(str)
    df.to_csv(csv_path, index=False, encoding="utf-8-sig")
    return csv_path


def export_styled_xlsx(rows: List[Dict], xlsx_path: str) -> str:
    os.makedirs(os.path.dirname(xlsx_path) or ".", exist_ok=True)
    columns = [
        ("sku", "SKU"),
        ("title", "Product Title (EN)"),
        ("title_th", "ชื่อสินค้า (TH)"),
        ("category_th", "หมวดหมู่"),
        ("price", "Current Price"),
        ("previous_price", "Previous Price"),
        ("price_drop", "Price Drop"),
        ("drop_pct", "Drop %"),
        ("currency", "Currency"),
        ("rating", "Rating"),
        ("in_stock", "In Stock"),
        ("supplier_code", "Supplier Contact"),
        ("source_url", "Source URL"),
    ]

    export_records = []
    for r in rows:
        export_records.append({label: r.get(key, "") for key, label in columns})

    df = pd.DataFrame(export_records)

    with pd.ExcelWriter(xlsx_path, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="CleanData")
        ws = writer.sheets["CleanData"]

        header_fill = PatternFill("solid", fgColor="16191D")
        header_font = Font(name="Tahoma", size=10, bold=True, color="5CC4A9")
        body_font = Font(name="Tahoma", size=10, color="1F2428")
        zebra_fill = PatternFill("solid", fgColor="F6F5F1")
        drop_fill = PatternFill("solid", fgColor="E6F4F0")
        drop_font = Font(name="Tahoma", size=10, bold=True, color="2D7A67")
        thin = Side(style="thin", color="D8D3C8")
        border = Border(left=thin, right=thin, top=thin, bottom=thin)

        ws.row_dimensions[1].height = 26
        for col_idx, (_, label) in enumerate(columns, 1):
            c = ws.cell(row=1, column=col_idx)
            c.fill = header_fill
            c.font = header_font
            c.alignment = Alignment(horizontal="center", vertical="center")
            c.border = border

        text_cols = {1, 12}  # SKU and Supplier Contact (preserve leading zeros!)
        money_cols = {5, 6, 7}

        for row_idx in range(2, len(df) + 2):
            ws.row_dimensions[row_idx].height = 21
            has_drop = float(ws.cell(row=row_idx, column=7).value or 0) > 0
            for col_idx in range(1, len(columns) + 1):
                cell = ws.cell(row=row_idx, column=col_idx)
                cell.border = border
                cell.font = drop_font if (col_idx in (7, 8) and has_drop) else body_font
                if col_idx in (7, 8) and has_drop:
                    cell.fill = drop_fill
                elif row_idx % 2 == 1:
                    cell.fill = zebra_fill

                if col_idx in text_cols:
                    cell.value = str(cell.value)
                    cell.number_format = "@"
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                elif col_idx in money_cols:
                    cell.number_format = "#,##0.00"
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                elif col_idx == 8:
                    cell.number_format = '0.0"%"'
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                elif col_idx in (9, 10, 11):
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                else:
                    cell.alignment = Alignment(horizontal="left", vertical="center")

        widths = [11, 38, 34, 18, 14, 14, 13, 10, 10, 9, 10, 17, 42]
        for idx, w in enumerate(widths, 1):
            col_letter = ws.cell(row=1, column=idx).column_letter
            ws.column_dimensions[col_letter].width = w

        ws.freeze_panes = "A2"
        ws.auto_filter.ref = f"A1:{ws.cell(row=1, column=len(columns)).column_letter}{len(df) + 1}"

    return xlsx_path


def export_dashboard_snapshot(
    rows: List[Dict],
    alerts_preview: List[Dict],
    stats: Dict,
    json_path: str,
) -> str:
    os.makedirs(os.path.dirname(json_path) or ".", exist_ok=True)
    payload = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "stats": stats,
        "alerts_preview": alerts_preview,
        "items": rows,
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return json_path
