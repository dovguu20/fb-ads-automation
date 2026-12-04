#!/usr/bin/env python3
"""Facebook Marketing API token health manager.

Facebook user tokens do not use the Threads ``th_refresh_token`` flow. This
module therefore monitors validity and expiry, records non-secret metadata, and
alerts before a human re-authorization is required. The access token itself is
read only from the process environment and is never written to SQLite or logs.
"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parent
STATE_DB = Path(os.environ.get("META_TOKEN_STATE_DB", ROOT / "data" / "meta-token-state.db"))
WARNING_DAYS = int(os.environ.get("META_TOKEN_WARNING_DAYS", "7"))
REQUIRED_SCOPES = {
    item.strip()
    for item in os.environ.get("META_REQUIRED_SCOPES", "ads_read,ads_management").split(",")
    if item.strip()
}


def get_token() -> str:
    """Return the runtime token from the protected environment only."""
    token = os.environ.get("META_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("Missing required environment variable: META_ACCESS_TOKEN")
    return token


def _graph_get(path: str, params: dict[str, Any]) -> dict[str, Any]:
    version = os.environ.get("META_API_VERSION", "v26.0").strip()
    url = f"https://graph.facebook.com/{version}/{path.lstrip('/')}?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")[:1000]
        raise RuntimeError(f"Meta token check failed with HTTP {exc.code}: {detail}") from exc


def inspect_token() -> dict[str, Any]:
    token = get_token()
    app_id = os.environ.get("META_APP_ID", "").strip()
    app_secret = os.environ.get("META_APP_SECRET", "").strip()
    inspector = f"{app_id}|{app_secret}" if app_id and app_secret else token
    payload = _graph_get("debug_token", {"input_token": token, "access_token": inspector})
    data = payload.get("data") or {}
    expires_at = int(data.get("expires_at") or 0)
    data_access_expires_at = int(data.get("data_access_expires_at") or 0)
    now = int(datetime.now(timezone.utc).timestamp())
    deadlines = [value for value in (expires_at, data_access_expires_at) if value > 0]
    effective_expiry = min(deadlines) if deadlines else 0
    seconds_left = effective_expiry - now if effective_expiry else None
    days_left = round(seconds_left / 86400, 2) if seconds_left is not None else None
    return {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "is_valid": bool(data.get("is_valid")),
        "type": data.get("type"),
        "app_id": str(data.get("app_id") or ""),
        "user_id": str(data.get("user_id") or ""),
        "issued_at": int(data.get("issued_at") or 0),
        "expires_at": expires_at,
        "data_access_expires_at": data_access_expires_at,
        "scopes": sorted(data.get("scopes") or []),
        "days_left": days_left,
        "warning": days_left is not None and days_left <= WARNING_DAYS,
    }


def _connect() -> sqlite3.Connection:
    STATE_DB.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(STATE_DB)
    connection.execute(
        """CREATE TABLE IF NOT EXISTS token_checks (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               checked_at TEXT NOT NULL,
               is_valid INTEGER NOT NULL,
               expires_at INTEGER NOT NULL,
               days_left REAL,
               status TEXT NOT NULL,
               details_json TEXT NOT NULL
           )"""
    )
    connection.execute(
        """CREATE TABLE IF NOT EXISTS token_state (
               singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
               last_status TEXT NOT NULL,
               last_alert_band TEXT NOT NULL DEFAULT ''
           )"""
    )
    return connection


def _status(info: dict[str, Any]) -> tuple[str, str]:
    if not info.get("is_valid"):
        return "invalid", "invalid"
    expected_app = os.environ.get("META_APP_ID", "").strip()
    if expected_app and info.get("app_id") != expected_app:
        return "wrong_app", "permissions"
    if not REQUIRED_SCOPES.issubset(set(info.get("scopes") or [])):
        return "missing_scopes", "permissions"
    days_left = info.get("days_left")
    if days_left is None:
        return "valid_no_expiry", ""
    if days_left <= 1:
        return "expires_1d", "1d"
    if days_left <= 3:
        return "expires_3d", "3d"
    if days_left <= WARNING_DAYS:
        return "expires_7d", "7d"
    return "valid", ""


def save_check(info: dict[str, Any]) -> tuple[str, bool]:
    status, alert_band = _status(info)
    with _connect() as connection:
        previous = connection.execute(
            "SELECT last_status, last_alert_band FROM token_state WHERE singleton = 1"
        ).fetchone()
        should_alert = alert_band != "" and (not previous or previous[1] != alert_band)
        connection.execute(
            "INSERT INTO token_checks (checked_at,is_valid,expires_at,days_left,status,details_json) VALUES (?,?,?,?,?,?)",
            (
                info["checked_at"],
                int(bool(info["is_valid"])),
                int(info.get("expires_at") or 0),
                info.get("days_left"),
                status,
                json.dumps(info, ensure_ascii=False, sort_keys=True),
            ),
        )
        connection.execute(
            """INSERT INTO token_state (singleton,last_status,last_alert_band) VALUES (1,?,?)
               ON CONFLICT(singleton) DO UPDATE SET
                 last_status=excluded.last_status,
                 last_alert_band=excluded.last_alert_band""",
            (status, alert_band),
        )
    return status, should_alert


def _telegram_chat_ids() -> list[str]:
    raw = os.environ.get("TELEGRAM_CHAT_IDS", "") or os.environ.get("TELEGRAM_CHAT_ID", "")
    return [item.strip() for item in raw.replace(";", ",").split(",") if item.strip()]


def send_alert(info: dict[str, Any], status: str) -> None:
    bot_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_ids = _telegram_chat_ids()
    if not bot_token or not chat_ids:
        raise RuntimeError("Telegram alert requested but bot/chat configuration is missing")
    days = info.get("days_left")
    remaining = "невідомо" if days is None else f"{days:.1f} дн."
    text = (
        "⚠️ Meta Marketing API token\n\n"
        f"Статус: {status}\n"
        f"Залишилось: {remaining}\n"
        "Потрібна повторна авторизація через AdsPower до завершення токена."
    )
    for chat_id in chat_ids:
        body = urllib.parse.urlencode({"chat_id": chat_id, "text": text}).encode()
        request = urllib.request.Request(
            f"https://api.telegram.org/bot{bot_token}/sendMessage",
            data=body,
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                json.load(response)
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"Telegram alert failed with HTTP {exc.code}") from exc


def check(notify: bool = False) -> dict[str, Any]:
    try:
        info = inspect_token()
    except RuntimeError as error:
        info = {
            "checked_at": datetime.now(timezone.utc).isoformat(),
            "is_valid": False,
            "type": None,
            "app_id": "",
            "user_id": "",
            "issued_at": 0,
            "expires_at": 0,
            "data_access_expires_at": 0,
            "scopes": [],
            "days_left": None,
            "warning": True,
            "error": str(error),
        }
    status, should_alert = save_check(info)
    if notify and should_alert:
        send_alert(info, status)
    return {**info, "status": status, "alert_sent": bool(notify and should_alert)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["check"])
    parser.add_argument("--notify", action="store_true")
    args = parser.parse_args()
    result = check(notify=args.notify)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    healthy = result["status"] in {
        "valid",
        "valid_no_expiry",
        "expires_7d",
        "expires_3d",
        "expires_1d",
    }
    return 0 if healthy else 2


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(json.dumps({"ok": False, "error": str(error)}), file=sys.stderr)
        raise SystemExit(2)
