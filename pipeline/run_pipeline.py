"""End-to-End CLI Entrypoint for Mewnook Price & Data Monitor Pipeline.

Usage:
    python pipeline/run_pipeline.py --demo-offline
    python pipeline/run_pipeline.py --live --pages 2
"""

from __future__ import annotations

import argparse
import os
import sys

# Ensure repo root is importable when invoked as `python pipeline/run_pipeline.py`
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

try:
    from dotenv import load_dotenv  # type: ignore
    load_dotenv()
except ImportError:
    pass

from pipeline.exporter import export_clean_csv, export_dashboard_snapshot, export_styled_xlsx
from pipeline.notifier import dispatch_alerts
from pipeline.scraper import load_offline_demo_products, scrape_live_books
from pipeline.storage import claim_alert_slot, count_sent_alerts, fetch_all_products, get_connection, upsert_products


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Mewnook Price & Data Monitor Pipeline")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--demo-offline", action="store_true", help="Run deterministic offline bilingual demo (default)")
    mode.add_argument("--live", action="store_true", help="Scrape live public pages from books.toscrape.com")
    parser.add_argument("--pages", type=int, default=int(os.getenv("MAX_PAGES", "1")), help="Pages to scrape in --live mode")
    parser.add_argument("--delay", type=float, default=float(os.getenv("REQUEST_DELAY_SEC", "1.0")), help="Polite delay (seconds)")
    parser.add_argument("--db-path", default=os.getenv("DB_PATH", "data/price_monitor.db"))
    parser.add_argument("--export-dir", default=os.getenv("EXPORT_DIR", "output"))
    parser.add_argument("--dashboard-json", default=os.getenv("DASHBOARD_JSON_PATH", "dashboard/public/data/monitor_snapshot.json"))
    parser.add_argument("--send-live-alerts", action="store_true", help="Actually call LINE/Telegram APIs using .env tokens")
    return parser.parse_args()


def main() -> int:
    # Ensure Thai console output works cleanly on Windows PowerShell
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except Exception:
            pass

    args = parse_args()
    use_live = bool(args.live)

    print("=== Mewnook Price & Data Monitor Pipeline ===")
    if use_live:
        target = os.getenv("TARGET_URL", "https://books.toscrape.com/")
        print(f"[1/4] Scraping live public sandbox: {target} (pages={args.pages}, delay={args.delay}s)")
        products = scrape_live_books(base_url=target, max_pages=args.pages, delay_sec=args.delay)
        raw_dupes_removed = 0
    else:
        print("[1/4] Running deterministic offline bilingual demo dataset (books.toscrape.com + Thai catalog)")
        products, raw_dupes_removed = load_offline_demo_products()

    print(f"      -> Extracted {len(products)} clean items ({raw_dupes_removed} raw duplicates stripped)")

    conn = get_connection(args.db_path)
    inserted, updated, drops = upsert_products(conn, products)
    stored_rows = fetch_all_products(conn)
    print(f"[2/4] SQLite Upsert complete: {inserted} inserted, {updated} updated, {len(stored_rows)} total rows in DB (0 duplicates)")

    alert_res = dispatch_alerts(
        drops=drops,
        claim_fn=lambda sku, price, ch: claim_alert_slot(conn, sku, price, ch),
        dry_run=not args.send_live_alerts,
    )
    print(
        f"[3/4] Alert Engine: {len(drops)} price drops detected | "
        f"{alert_res['alerts_triggered']} alerts triggered | "
        f"{alert_res['alerts_deduped']} duplicate alerts prevented"
    )

    csv_path = os.path.join(args.export_dir, "books_clean_utf8sig.csv")
    xlsx_path = os.path.join(args.export_dir, "books_clean_formatted.xlsx")
    export_clean_csv(stored_rows, csv_path)
    export_styled_xlsx(stored_rows, xlsx_path)

    stats = {
        "mode": "live" if use_live else "demo-offline",
        "total_items": len(stored_rows),
        "raw_duplicates_removed": raw_dupes_removed,
        "price_drops_count": len(drops),
        "alerts_sent_total": count_sent_alerts(conn),
        "alerts_deduped_last_run": alert_res["alerts_deduped"],
    }
    export_dashboard_snapshot(stored_rows, alert_res["payloads"], stats, args.dashboard_json)
    conn.close()

    print("[4/4] Exported clean deliverables:")
    print(f"      - CSV (utf-8-sig) : {csv_path}")
    print(f"      - Excel (.xlsx)   : {xlsx_path}")
    print(f"      - Dashboard JSON  : {args.dashboard_json}")
    print("=== Pipeline finished cleanly (Exit 0) ===")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
