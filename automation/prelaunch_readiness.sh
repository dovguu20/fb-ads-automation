#!/usr/bin/env bash
set -euo pipefail

automation_root="$(cd "$(dirname "$0")" && pwd)"
service_name="europe-agency-meta-ads"
account_name="${USER:-europe-agency}"

export META_API_VERSION="${META_API_VERSION:-v26.0}"
export META_AD_ACCOUNT_ID="${META_AD_ACCOUNT_ID:-333990228720844}"
export META_PAGE_ID="${META_PAGE_ID:-1306928659165439}"
export META_PIXEL_ID="${META_PIXEL_ID:-3987509884878976}"
export META_SITE_URL="${META_SITE_URL:-https://models.voltquay.com/}"

python3 "$automation_root/validate_launch.py"

if [[ -z "${META_ACCESS_TOKEN:-}" ]] && command -v security >/dev/null 2>&1; then
  meta_token="$(security find-generic-password -w -a "$account_name" -s "$service_name" 2>/dev/null || true)"
  if [[ -n "$meta_token" ]]; then
    export META_ACCESS_TOKEN="$meta_token"
  fi
  unset meta_token
fi

python3 "$automation_root/meta_ads.py" readiness

if [[ "${1:-}" == "--capi-test" ]]; then
  python3 "$automation_root/meta_ads.py" capi-test
fi
