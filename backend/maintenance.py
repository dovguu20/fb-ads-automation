#!/usr/bin/env python3
from __future__ import annotations

import argparse
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path


DB_PATH = Path(os.getenv("DATABASE_PATH", "/var/lib/traffic-models/leads.db"))
BACKUP_DIR = Path(os.getenv("BACKUP_DIR", "/var/lib/traffic-models/backups"))


def backup(retention_days: int) -> Path:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    destination = BACKUP_DIR / f"leads-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.db"
    with sqlite3.connect(DB_PATH) as source, sqlite3.connect(destination) as target:
        source.backup(target)
    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    for candidate in BACKUP_DIR.glob("leads-*.db"):
        if datetime.fromtimestamp(candidate.stat().st_mtime, timezone.utc) < cutoff:
            candidate.unlink()
    return destination


def purge(retention_days: int) -> int:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=retention_days)).isoformat()
    with sqlite3.connect(DB_PATH) as db:
        cursor = db.execute("DELETE FROM leads WHERE created_at < ?", (cutoff,))
        db.execute("PRAGMA optimize")
        db.commit()
        return cursor.rowcount


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["backup", "purge"])
    parser.add_argument("--days", type=int, default=90)
    args = parser.parse_args()
    if args.command == "backup":
        print(backup(min(max(args.days, 1), 365)))
    else:
        print(purge(min(max(args.days, 1), 3650)))


if __name__ == "__main__":
    main()
