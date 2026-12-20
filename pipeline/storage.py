"""SQLite storage layer with idempotent upserts & SHA-256 alert deduplication.

Follows Mewnook Database Engineering Floor:
- Explicit Primary Keys, Foreign Keys, UNIQUE & CHECK constraints
- Parameterized queries only (zero SQL string concatenation)
- Idempotent upsert (`ON CONFLICT(sku) DO UPDATE`) so reruns create 0 duplicates
- Persistent `sent_alerts` deduplication ledger preventing duplicate LINE/Telegram spam
"""

from __future__ import annotations

import hashlib
import os
import sqlite3
from datetime import datetime, timezone
from typing import Dict, List, Tuple

from pipeline.scraper import ScrapedProduct


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
    sku TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    title_th TEXT NOT NULL,
    category TEXT NOT NULL,
    category_th TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    previous_price REAL NOT NULL CHECK (previous_price >= 0),
    currency TEXT NOT NULL DEFAULT 'GBP',
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    in_stock INTEGER NOT NULL CHECK (in_stock IN (0, 1)),
    supplier_code TEXT NOT NULL,
    source_url TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    recorded_at TEXT NOT NULL,
    FOREIGN KEY (sku) REFERENCES products(sku) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_products_category_price
    ON products (category, price);

CREATE INDEX IF NOT EXISTS idx_price_history_sku_time
    ON price_history (sku, recorded_at);

CREATE TABLE IF NOT EXISTS sent_alerts (
    event_key TEXT PRIMARY KEY,
    sku TEXT NOT NULL,
    price REAL NOT NULL,
    channel TEXT NOT NULL,
    sent_at TEXT NOT NULL,
    FOREIGN KEY (sku) REFERENCES products(sku) ON DELETE CASCADE
);
"""


def get_connection(db_path: str) -> sqlite3.Connection:
    parent = os.path.dirname(db_path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA_SQL)
    return conn


def compute_alert_key(sku: str, price: float, channel: str = "all") -> str:
    """Deterministic SHA-256 deduplication key for a specific SKU + price point."""
    raw = f"{sku}|{price:.2f}|{channel}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def upsert_products(
    conn: sqlite3.Connection,
    products: List[ScrapedProduct],
) -> Tuple[int, int, List[dict]]:
    """Idempotently upsert products and return (inserted_count, updated_count, price_drops)."""
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    inserted = 0
    updated = 0
    drops: List[dict] = []

    with conn:
        for p in products:
            existing = conn.execute(
                "SELECT price, previous_price FROM products WHERE sku = ?",
                (p.sku,),
            ).fetchone()

            if existing is None:
                inserted += 1
                prev_price = p.previous_price
            else:
                updated += 1
                # Preserve prior price if current price changed; otherwise keep stored reference
                prev_price = existing["price"] if existing["price"] != p.price else existing["previous_price"]

            conn.execute(
                """
                INSERT INTO products (
                    sku, title, title_th, category, category_th,
                    price, previous_price, currency, rating, in_stock,
                    supplier_code, source_url, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(sku) DO UPDATE SET
                    title = excluded.title,
                    title_th = excluded.title_th,
                    category = excluded.category,
                    category_th = excluded.category_th,
                    previous_price = CASE
                        WHEN products.price != excluded.price THEN products.price
                        ELSE products.previous_price
                    END,
                    price = excluded.price,
                    currency = excluded.currency,
                    rating = excluded.rating,
                    in_stock = excluded.in_stock,
                    supplier_code = excluded.supplier_code,
                    source_url = excluded.source_url,
                    updated_at = excluded.updated_at
                """,
                (
                    p.sku, p.title, p.title_th, p.category, p.category_th,
                    p.price, prev_price, p.currency, p.rating, int(p.in_stock),
                    p.supplier_code, p.source_url, now_iso,
                ),
            )

            # Record history only when new or price changed
            if existing is None or existing["price"] != p.price:
                conn.execute(
                    "INSERT INTO price_history (sku, price, recorded_at) VALUES (?, ?, ?)",
                    (p.sku, p.price, now_iso),
                )

            if prev_price > p.price:
                drop_amt = round(prev_price - p.price, 2)
                drop_pct = round((drop_amt / prev_price) * 100, 1) if prev_price > 0 else 0.0
                drops.append(
                    {
                        "sku": p.sku,
                        "title": p.title,
                        "title_th": p.title_th,
                        "category": p.category,
                        "category_th": p.category_th,
                        "previous_price": prev_price,
                        "price": p.price,
                        "drop_amount": drop_amt,
                        "drop_pct": drop_pct,
                        "currency": p.currency,
                        "source_url": p.source_url,
                    }
                )

    return inserted, updated, drops


def claim_alert_slot(
    conn: sqlite3.Connection,
    sku: str,
    price: float,
    channel: str = "line",
) -> bool:
    """Return True ONLY the first time this (sku, price, channel) alert is recorded."""
    event_key = compute_alert_key(sku, price, channel)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with conn:
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO sent_alerts (event_key, sku, price, channel, sent_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (event_key, sku, price, channel, now_iso),
        )
    return cur.rowcount == 1


def fetch_all_products(conn: sqlite3.Connection) -> List[Dict]:
    """Read all stored products sorted by SKU without using SELECT *."""
    rows = conn.execute(
        """
        SELECT
            sku, title, title_th, category, category_th,
            price, previous_price, currency, rating, in_stock,
            supplier_code, source_url, updated_at
        FROM products
        ORDER BY sku ASC
        """
    ).fetchall()
    result = []
    for r in rows:
        item = dict(r)
        item["in_stock"] = bool(item["in_stock"])
        diff = round(item["previous_price"] - item["price"], 2)
        item["price_drop"] = diff if diff > 0 else 0.0
        item["drop_pct"] = (
            round((diff / item["previous_price"]) * 100, 1)
            if diff > 0 and item["previous_price"] > 0
            else 0.0
        )
        result.append(item)
    return result


def count_sent_alerts(conn: sqlite3.Connection) -> int:
    row = conn.execute("SELECT COUNT(event_key) AS total FROM sent_alerts").fetchone()
    return int(row["total"]) if row else 0
