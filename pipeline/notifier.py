"""LINE Messaging API (Flex Message) & Telegram Bot notification module.

Safe by default:
- If `dry_run=True` or tokens are unset, builds the exact Flex/Telegram payload
  without making external network calls and saves a JSON preview.
- Combined with `storage.claim_alert_slot`, guarantees zero duplicate alert spam.
"""

from __future__ import annotations

import os
from typing import Dict, List

import requests


def build_line_flex_payload(drop: Dict) -> Dict:
    """Build an authentic LINE Messaging API Flex Bubble message for a price drop."""
    return {
        "type": "flex",
        "altText": f"[Mewnook Alert] Price drop on SKU {drop['sku']}: {drop['price']:.2f} {drop['currency']}",
        "contents": {
            "type": "bubble",
            "size": "kilo",
            "header": {
                "type": "box",
                "layout": "vertical",
                "backgroundColor": "#16191D",
                "contents": [
                    {
                        "type": "text",
                        "text": "MEWNOOK · PRICE DROP ALERT",
                        "color": "#5CC4A9",
                        "weight": "bold",
                        "size": "xs",
                    },
                    {
                        "type": "text",
                        "text": f"SKU {drop['sku']} (-{drop['drop_pct']}%)",
                        "color": "#EDEFF2",
                        "weight": "bold",
                        "size": "md",
                        "margin": "xs",
                    },
                ],
            },
            "body": {
                "type": "box",
                "layout": "vertical",
                "spacing": "sm",
                "contents": [
                    {"type": "text", "text": drop["title_th"], "weight": "bold", "size": "sm", "wrap": True},
                    {"type": "text", "text": drop["title"], "size": "xs", "color": "#525B64", "wrap": True},
                    {
                        "type": "box",
                        "layout": "baseline",
                        "margin": "md",
                        "contents": [
                            {"type": "text", "text": f"{drop['currency']} {drop['price']:.2f}", "weight": "bold", "size": "lg", "color": "#2D7A67"},
                            {"type": "text", "text": f"was {drop['previous_price']:.2f}", "size": "xs", "color": "#A84B3E", "margin": "sm"},
                        ],
                    },
                ],
            },
        },
    }


def dispatch_alerts(
    drops: List[Dict],
    claim_fn,
    dry_run: bool = True,
    timeout_sec: int = 10,
) -> Dict:
    """Filter drops through SHA-256 deduplication and dispatch (or preview in dry-run)."""
    line_token = os.getenv("LINE_CHANNEL_ACCESS_TOKEN", "").strip()
    line_to = os.getenv("LINE_TARGET_USER_ID", "").strip()
    tg_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat = os.getenv("TELEGRAM_CHAT_ID", "").strip()

    triggered_payloads: List[Dict] = []
    skipped_duplicates = 0

    for drop in drops:
        is_first_time = claim_fn(drop["sku"], drop["price"], "line_telegram")
        if not is_first_time:
            skipped_duplicates += 1
            continue

        flex_msg = build_line_flex_payload(drop)
        tg_text = (
            f"Mewnook Price Drop Alert\n"
            f"SKU: {drop['sku']} | {drop['title_th']}\n"
            f"Price: {drop['currency']} {drop['price']:.2f} "
            f"(was {drop['previous_price']:.2f}, -{drop['drop_pct']}%)"
        )

        delivery_status = "dry-run-preview"
        if not dry_run and line_token and line_to:
            resp = requests.post(
                "https://api.line.me/v2/bot/message/push",
                headers={
                    "Authorization": f"Bearer {line_token}",
                    "Content-Type": "application/json",
                },
                json={"to": line_to, "messages": [flex_msg]},
                timeout=timeout_sec,
            )
            resp.raise_for_status()
            delivery_status = "sent-line"

        if not dry_run and tg_token and tg_chat:
            resp = requests.post(
                f"https://api.telegram.org/bot{tg_token}/sendMessage",
                json={"chat_id": tg_chat, "text": tg_text},
                timeout=timeout_sec,
            )
            resp.raise_for_status()
            delivery_status = "sent-line-telegram" if delivery_status == "sent-line" else "sent-telegram"

        triggered_payloads.append(
            {
                "sku": drop["sku"],
                "title": drop["title"],
                "title_th": drop["title_th"],
                "price": drop["price"],
                "previous_price": drop["previous_price"],
                "drop_pct": drop["drop_pct"],
                "currency": drop["currency"],
                "status": delivery_status,
                "line_flex": flex_msg,
                "telegram_text": tg_text,
            }
        )

    return {
        "alerts_triggered": len(triggered_payloads),
        "alerts_deduped": skipped_duplicates,
        "payloads": triggered_payloads,
    }
