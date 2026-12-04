#!/usr/bin/env bash
set -euo pipefail

set -a
source /etc/traffic-models/api.env
set +a

telegram_handle=codex_smoke_20260905
payload='{"name":"Infrastructure Smoke Test","age":24,"country":"UA","telegram":"codex_smoke_20260905","experience":"none","adultConfirmed":true,"privacyConsent":true,"analyticsConsent":false,"utmSource":"vps-smoke"}'

created="$(curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data "$payload" \
  http://127.0.0.1:8787/api/leads)"
lead_id="$(python3 -c 'import json,sys; data=json.loads(sys.argv[1]); assert data["ok"]; print(data["lead_id"])' "$created")"

admin_code="$(curl --silent --output /dev/null --write-out '%{http_code}' \
  -H "Authorization: Bearer $ADMIN_API_KEY" \
  'http://127.0.0.1:8787/api/admin/leads?limit=1')"
test "$admin_code" = 200

DATABASE_PATH="$DATABASE_PATH" TELEGRAM_HANDLE="$telegram_handle" LEAD_ID="$lead_id" \
  /opt/traffic-models/backend/venv/bin/python - <<'PY'
import os
import sqlite3

with sqlite3.connect(os.environ["DATABASE_PATH"]) as db:
    row = db.execute(
        "SELECT id, analytics_consent, telegram_notified, meta_capi_sent FROM leads WHERE id = ? AND telegram = ?",
        (os.environ["LEAD_ID"], os.environ["TELEGRAM_HANDLE"]),
    ).fetchone()
    assert row is not None
    assert row[1:] == (0, 0, 0)
    db.execute("DELETE FROM leads WHERE id = ?", (os.environ["LEAD_ID"],))
    db.commit()

print("lead_create=ok admin_auth=ok external_notifications=off cleanup=ok")
PY
