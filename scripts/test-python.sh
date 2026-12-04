#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test_dir="$(mktemp -d "${TMPDIR:-/tmp}/fb-ads-tests.XXXXXX")"
# Explicit local-only test values. No production env, bot delivery or Meta calls.
PYTHONPATH=backend:automation \
DATABASE_PATH="$test_dir/leads.db" \
ADMIN_API_KEY=test-admin-key \
IP_HASH_SALT=local-test-salt \
TELEGRAM_BOT_TOKEN= TELEGRAM_CHAT_ID= TELEGRAM_CHAT_IDS= \
META_ACCESS_TOKEN= META_PIXEL_ID= \
.venv/bin/python -m pytest backend/tests automation/tests -q "$@"
printf 'Local test database: %s\n' "$test_dir/leads.db"
