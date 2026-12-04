#!/bin/zsh
set -euo pipefail

service_name="europe-agency-meta-ads"
account_name="${USER:-europe-agency}"

read -r -s "meta_token?Paste Meta access token (input is hidden): "
printf '\n'

if [[ ${#meta_token} -lt 40 ]]; then
  unset meta_token
  print -u2 "Token looks too short; nothing was saved."
  exit 2
fi

security add-generic-password \
  -U \
  -a "$account_name" \
  -s "$service_name" \
  -w "$meta_token" >/dev/null

unset meta_token
print "Meta token saved in macOS Keychain."
