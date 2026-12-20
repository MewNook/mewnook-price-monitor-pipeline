"""Polite public web scraper with offline deterministic demo mode.

Demonstrates Mewnook Data Quality Floor:
- Polite User-Agent + configurable delay & timeout
- Clean normalization (SKU zero-padding, currency parsing, whitespace cleanup)
- Preserves leading zeros on SKU & phone/code fields
- Public non-PDPA target only (`books.toscrape.com`)
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, asdict
from html.parser import HTMLParser
from typing import List, Optional
from urllib.parse import urljoin

import requests

try:
    from bs4 import BeautifulSoup  # type: ignore
except ImportError:
    BeautifulSoup = None


RATING_MAP = {"One": 1, "Two": 2, "Three": 3, "Four": 4, "Five": 5}

CATEGORY_TH_MAP = {
    "Travel": "ท่องเที่ยว",
    "Mystery": "สืบสวนสอบสวน",
    "Science": "วิทยาศาสตร์",
    "Business": "ธุรกิจและการเงิน",
    "Technology": "เทคโนโลยี",
    "Design": "ดีไซน์และศิลปะ",
    "Fiction": "วรรณกรรม",
    "Catalog": "หมวดทั่วไป",
}


@dataclass(frozen=True)
class ScrapedProduct:
    sku: str
    title: str
    title_th: str
    category: str
    category_th: str
    price: float
    previous_price: float
    currency: str
    rating: int
    in_stock: bool
    supplier_code: str
    source_url: str

    def to_dict(self) -> dict:
        return asdict(self)


def clean_text(value: str) -> str:
    """Trim leading/trailing whitespace and collapse internal spacing."""
    return re.sub(r"\s+", " ", (value or "").strip())


def parse_price(raw_price: str) -> float:
    """Strip currency symbols (£, ฿, $, commas) and parse a clean float."""
    cleaned = re.sub(r"[^\d.]", "", str(raw_price or ""))
    return round(float(cleaned), 2) if cleaned else 0.0


def normalize_sku(raw_sku: str, width: int = 5) -> str:
    """Keep leading zeros intact (e.g. '412' -> '00412')."""
    digits = re.sub(r"\D+", "", str(raw_sku or ""))
    if not digits:
        return "00000"
    return digits.zfill(width)


def normalize_phone_code(raw_code: str) -> str:
    """Keep leading zero on contact/supplier codes (e.g. '081 234 5678' -> '081-234-5678')."""
    digits = re.sub(r"\D+", "", str(raw_code or ""))
    if len(digits) == 10:
        return f"{digits[:3]}-{digits[3:6]}-{digits[6:]}"
    return digits


class _FallbackBookHTMLParser(HTMLParser):
    """Minimal stdlib HTML parser fallback when bs4 is not installed."""

    def __init__(self) -> None:
        super().__init__()
        self.items: List[dict] = []
        self._in_article = False
        self._in_price = False
        self._in_avail = False
        self._current: dict = {}

    def handle_starttag(self, tag: str, attrs: list) -> None:
        attr_map = dict(attrs)
        cls = attr_map.get("class", "")
        if tag == "article" and "product_pod" in cls:
            self._in_article = True
            self._current = {"title": "", "href": "", "price": "", "rating": "Three", "avail": ""}
        elif self._in_article:
            if tag == "p" and "star-rating" in cls:
                parts = cls.split()
                self._current["rating"] = parts[1] if len(parts) > 1 else "Three"
            elif tag == "a" and attr_map.get("title"):
                self._current["title"] = attr_map.get("title", "")
                self._current["href"] = attr_map.get("href", "")
            elif tag == "p" and "price_color" in cls:
                self._in_price = True
            elif tag == "p" and "availability" in cls:
                self._in_avail = True

    def handle_data(self, data: str) -> None:
        if self._in_price:
            self._current["price"] += data
        elif self._in_avail:
            self._current["avail"] += data

    def handle_endtag(self, tag: str) -> None:
        if tag == "p":
            self._in_price = False
            self._in_avail = False
        elif tag == "article" and self._in_article:
            self._in_article = False
            if self._current.get("title"):
                self.items.append(self._current)


def parse_books_html(html: str, base_url: str, start_idx: int = 1) -> List[ScrapedProduct]:
    """Parse product cards from books.toscrape.com HTML into clean ScrapedProduct objects."""
    raw_cards: List[dict] = []

    if BeautifulSoup is not None:
        soup = BeautifulSoup(html, "html.parser")
        for pod in soup.select("article.product_pod"):
            a_tag = pod.select_one("h3 a")
            price_tag = pod.select_one("p.price_color")
            avail_tag = pod.select_one("p.instock.availability")
            rating_tag = pod.select_one("p.star-rating")
            rating_word = "Three"
            if rating_tag:
                for c in rating_tag.get("class", []):
                    if c in RATING_MAP:
                        rating_word = c
                        break
            if a_tag:
                raw_cards.append(
                    {
                        "title": a_tag.get("title") or a_tag.get_text(strip=True),
                        "href": a_tag.get("href", ""),
                        "price": price_tag.get_text(strip=True) if price_tag else "0",
                        "rating": rating_word,
                        "avail": avail_tag.get_text(" ", strip=True) if avail_tag else "In stock",
                    }
                )
    else:
        parser = _FallbackBookHTMLParser()
        parser.feed(html)
        raw_cards = parser.items

    products: List[ScrapedProduct] = []
    for offset, card in enumerate(raw_cards):
        seq = start_idx + offset
        price_val = parse_price(card["price"])
        products.append(
            ScrapedProduct(
                sku=normalize_sku(str(seq)),
                title=clean_text(card["title"]),
                title_th=clean_text(card["title"]),
                category="Catalog",
                category_th=CATEGORY_TH_MAP["Catalog"],
                price=price_val,
                previous_price=price_val,
                currency="GBP",
                rating=RATING_MAP.get(card["rating"], 3),
                in_stock="in stock" in card["avail"].lower(),
                supplier_code=normalize_phone_code(f"081234{seq:04d}"),
                source_url=urljoin(base_url, card["href"]),
            )
        )
    return products


def scrape_live_books(
    base_url: str = "https://books.toscrape.com/",
    max_pages: int = 1,
    delay_sec: float = 1.0,
    timeout_sec: int = 15,
) -> List[ScrapedProduct]:
    """Fetch public pages politely from books.toscrape.com with timeout & delay."""
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": "Mewnook-PriceMonitor-Demo/1.0 (+https://books.toscrape.com; polite-portfolio-demo)"
        }
    )

    all_items: List[ScrapedProduct] = []
    next_url: Optional[str] = base_url

    for page_num in range(1, max_pages + 1):
        if not next_url:
            break
        resp = session.get(next_url, timeout=timeout_sec)
        resp.raise_for_status()
        resp.encoding = "utf-8"

        page_items = parse_books_html(resp.text, base_url=next_url, start_idx=len(all_items) + 1)
        all_items.extend(page_items)

        # Follow pagination link politely
        match = re.search(r'<li class="next">\s*<a href="([^"]+)"', resp.text)
        next_url = urljoin(next_url, match.group(1)) if match else None

        if page_num < max_pages and next_url and delay_sec > 0:
            time.sleep(delay_sec)

    return all_items


def load_offline_demo_products() -> tuple[List[ScrapedProduct], int]:
    """Return a realistic bilingual dataset (with intentional raw duplicates cleaned).

    Simulates scraping `books.toscrape.com` + messy Thai/EN supplier feeds so the
    pipeline, SQLite upsert, Excel utf-8-sig export, and LINE alerts can be tested
    deterministically offline with zero network dependency.
    """
    raw_rows = [
        (" 00412 ", "  A Light in the Attic  ", "แสงไฟใต้หลังคา (ฉบับสะสม)", "Fiction", "£ 19.50", "£ 24.90", 4, True, "081 234 5678", "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html"),
        ("00412", "A Light in the Attic", "แสงไฟใต้หลังคา (ฉบับสะสม)", "Fiction", "19.50", "24.90", 4, True, "081-234-5678", "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html"),  # Intentional duplicate!
        (" 00415 ", " Tipping the Velvet ", "เรื่องเล่ากำมะหยี่", "Fiction", "£ 53.74", "£ 53.74", 3, True, "082 555 0199", "https://books.toscrape.com/catalogue/tipping-the-velvet_999/index.html"),
        (" 00418 ", " Sharp Objects ", "ปมลับวัตถุคม", "Mystery", "£ 21.80", "£ 29.00", 5, True, "089-777-1122", "https://books.toscrape.com/catalogue/sharp-objects_997/index.html"),
        (" 00421 ", " Sapiens: A Brief History of Humankind ", "เซเปียนส์ ประวัติย่อมนุษยชาติ", "Science", "£ 42.50", "£ 42.50", 5, True, "062 888 3344", "https://books.toscrape.com/catalogue/sapiens-a-brief-history-of-humankind_996/index.html"),
        (" 00425 ", " The Dirty Little Secrets of Getting Your Dream Job ", "คู่มือเตรียมความพร้อมสายงานเทค", "Business", "£ 18.90", "£ 26.50", 4, True, "084-110-2299", "https://books.toscrape.com/catalogue/the-dirty-little-secrets_994/index.html"),
        ("00425", "The Dirty Little Secrets of Getting Your Dream Job", "คู่มือเตรียมความพร้อมสายงานเทค", "Business", "£18.90", "£26.50", 4, True, "0841102299", "https://books.toscrape.com/catalogue/the-dirty-little-secrets_994/index.html"),  # Intentional duplicate!
        (" 00429 ", " Clean Architecture Field Notes ", "บันทึกโครงสร้างซอฟต์แวร์สะอาด", "Technology", "£ 34.00", "£ 34.00", 5, True, "086 300 4455", "https://books.toscrape.com/catalogue/clean-architecture-demo/index.html"),
        (" 00433 ", " Practical SQL & Indexing Handbook ", "คู่มือปรับจูนฐานข้อมูล SQL", "Technology", "£ 22.40", "£ 28.00", 5, True, "081-990-7766", "https://books.toscrape.com/catalogue/practical-sql-demo/index.html"),
        (" 00438 ", " Minimalist Grid Systems for Web ", "ระบบกริด 8px สำหรับออกแบบเว็บ", "Design", "£ 31.20", "£ 31.20", 4, True, "090 412 8899", "https://books.toscrape.com/catalogue/minimalist-grid-demo/index.html"),
        (" 00442 ", " Wandering Northern Trails ", "เส้นทางท่องเที่ยวภาคเหนือ", "Travel", "£ 16.75", "£ 16.75", 4, True, "085-601-2345", "https://books.toscrape.com/catalogue/wandering-trails-demo/index.html"),
        (" 00447 ", " Automating Daily Spreadsheets with Python ", "เขียน Python คลีนไฟล์ Excel อัตโนมัติ", "Technology", "£ 17.90", "£ 24.50", 5, True, "083 222 9087", "https://books.toscrape.com/catalogue/python-excel-demo/index.html"),
        (" 00451 ", " Detective on the Midnight Train ", "คดีปริศนาขบวนรถไฟเที่ยงคืน", "Mystery", "£ 27.60", "£ 27.60", 3, False, "087-441-5566", "https://books.toscrape.com/catalogue/midnight-train-demo/index.html"),
        (" 00456 ", " Design Tokens in Production ", "วางระบบสีและฟอนต์มาตรฐานเว็บ", "Design", "£ 29.90", "£ 29.90", 4, True, "088 123 0099", "https://books.toscrape.com/catalogue/design-tokens-demo/index.html"),
    ]

    seen_skus = set()
    cleaned: List[ScrapedProduct] = []
    dupes_removed = 0

    for row in raw_rows:
        sku = normalize_sku(row[0])
        if sku in seen_skus:
            dupes_removed += 1
            continue
        seen_skus.add(sku)
        cat = clean_text(row[3])
        cleaned.append(
            ScrapedProduct(
                sku=sku,
                title=clean_text(row[1]),
                title_th=clean_text(row[2]),
                category=cat,
                category_th=CATEGORY_TH_MAP.get(cat, cat),
                price=parse_price(row[4]),
                previous_price=parse_price(row[5]),
                currency="GBP",
                rating=int(row[6]),
                in_stock=bool(row[7]),
                supplier_code=normalize_phone_code(row[8]),
                source_url=clean_text(row[9]),
            )
        )

    return cleaned, dupes_removed
