#!/bin/zsh
set -euo pipefail

project_root="/Users/mac/Downloads/CLAUDE ⚠️/TRAFFIC MODELS"
mcp_entry="$project_root/integrations/byadsco-meta-ads-mcp/dist/index.js"
service_name="europe-agency-meta-ads"
account_name="${USER:-europe-agency}"

export META_API_VERSION="v26.0"
export META_AD_ACCOUNT_ID="333990228720844"
export META_PAGE_ID="1306928659165439"
export META_PIXEL_ID="3987509884878976"
export EA_META_ALLOWED_AD_ACCOUNT_ID="333990228720844"
export EA_META_CREATE_STATUS="PAUSED"
export EA_META_MAX_DAILY_BUDGET_CENTS="300"
export EA_META_PORTFOLIO_DAILY_CAP_CENTS="4500"
export LOG_LEVEL="error"

meta_token="$(security find-generic-password -w -a "$account_name" -s "$service_name" 2>/dev/null || true)"
if [[ -n "$meta_token" ]]; then
  export META_ACCESS_TOKEN="$meta_token"
fi
unset meta_token

exec node "$mcp_entry" --transport stdio
