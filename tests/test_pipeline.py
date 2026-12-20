"""Automated quality-floor tests for Mewnook Price & Data Monitor Pipeline.

Run with:
    python -m unittest discover -s tests -v
"""

from __future__ import annotations

import os
import tempfile
import unittest

import openpyxl

from pipeline.exporter import export_clean_csv, export_styled_xlsx
from pipeline.notifier import dispatch_alerts
from pipeline.scraper import (
    load_offline_demo_products,
    normalize_phone_code,
    normalize_sku,
    parse_books_html,
    parse_price,
)
from pipeline.storage import (
    claim_alert_slot,
    count_sent_alerts,
    fetch_all_products,
    get_connection,
    upsert_products,
)


SAMPLE_HTML = """
<html><body>
  <article class="product_pod">
    <p class="star-rating Five"></p>
    <h3><a href="catalogue/clean-code_1/index.html" title="Clean Code Handbook">Clean Code</a></h3>
    <p class="price_color">£32.50</p>
    <p class="instock availability">In stock</p>
  </article>
</body></html>
"""


class TestMewnookPipeline(unittest.TestCase):
    def test_normalization_preserves_leading_zeros_and_strips_currency(self):
        self.assertEqual(normalize_sku(" 412 "), "00412")
        self.assertEqual(normalize_phone_code("081 234 5678"), "081-234-5678")
        self.assertEqual(parse_price("£ 19.50"), 19.5)
        self.assertEqual(parse_price("฿ 1,890.-"), 1890.0)

    def test_html_parser_extracts_book_card(self):
        items = parse_books_html(SAMPLE_HTML, base_url="https://books.toscrape.com/")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0].sku, "00001")
        self.assertEqual(items[0].title, "Clean Code Handbook")
        self.assertEqual(items[0].price, 32.50)
        self.assertEqual(items[0].rating, 5)
        self.assertTrue(items[0].in_stock)

    def test_sqlite_upsert_and_alert_deduplication_are_idempotent(self):
        products, dupes_removed = load_offline_demo_products()
        self.assertGreater(dupes_removed, 0)

        with tempfile.TemporaryDirectory() as tmp:
            db_path = os.path.join(tmp, "test.db")
            conn = get_connection(db_path)

            # Run 1
            ins1, upd1, drops1 = upsert_products(conn, products)
            self.assertEqual(ins1, len(products))
            self.assertEqual(upd1, 0)
            self.assertGreater(len(drops1), 0)

            res1 = dispatch_alerts(
                drops1,
                claim_fn=lambda sku, price, ch: claim_alert_slot(conn, sku, price, ch),
                dry_run=True,
            )
            self.assertEqual(res1["alerts_triggered"], len(drops1))
            self.assertEqual(res1["alerts_deduped"], 0)

            # Run 2 & Run 3 (identical data -> 0 duplicate rows, 0 duplicate alerts!)
            for _ in range(2):
                ins_n, upd_n, drops_n = upsert_products(conn, products)
                self.assertEqual(ins_n, 0)
                self.assertEqual(upd_n, len(products))
                self.assertEqual(len(fetch_all_products(conn)), len(products))

                res_n = dispatch_alerts(
                    drops_n,
                    claim_fn=lambda sku, price, ch: claim_alert_slot(conn, sku, price, ch),
                    dry_run=True,
                )
                self.assertEqual(res_n["alerts_triggered"], 0)
                self.assertEqual(res_n["alerts_deduped"], len(drops_n))

            self.assertEqual(count_sent_alerts(conn), len(drops1))
            conn.close()

    def test_csv_has_utf8_bom_and_xlsx_keeps_leading_zeros(self):
        products, _ = load_offline_demo_products()
        with tempfile.TemporaryDirectory() as tmp:
            db_path = os.path.join(tmp, "export.db")
            conn = get_connection(db_path)
            upsert_products(conn, products)
            rows = fetch_all_products(conn)
            conn.close()

            csv_path = os.path.join(tmp, "out.csv")
            xlsx_path = os.path.join(tmp, "out.xlsx")
            export_clean_csv(rows, csv_path)
            export_styled_xlsx(rows, xlsx_path)

            # Check UTF-8-SIG BOM bytes (EF BB BF)
            with open(csv_path, "rb") as f:
                raw_bytes = f.read(3)
            self.assertEqual(raw_bytes, b"\xef\xbb\xbf")

            # Check XLSX cell format & leading zero preservation
            wb = openpyxl.load_workbook(xlsx_path)
            ws = wb["CleanData"]
            self.assertEqual(str(ws["A2"].value), "00412")
            self.assertEqual(ws["A2"].number_format, "@")
            self.assertTrue(str(ws["L2"].value).startswith("0"))
            self.assertEqual(ws["L2"].number_format, "@")


if __name__ == "__main__":
    unittest.main()
