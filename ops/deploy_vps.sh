#!/usr/bin/env bash
set -euo pipefail

archive=/tmp/traffic-models-deploy-20260905.tgz
app_root=/opt/traffic-models
config_root=/etc/traffic-models
data_root=/var/lib/traffic-models

test -f "$archive"

if ! getent passwd traffic-models >/dev/null; then
  useradd --system --home-dir "$app_root" --shell /usr/sbin/nologin traffic-models
fi

install -d -o root -g root -m 0755 "$app_root" "$config_root"
install -d -o traffic-models -g traffic-models -m 0750 "$data_root" "$data_root/backups"
tar -xzf "$archive" -C "$app_root"

python3 -m venv "$app_root/backend/venv"
"$app_root/backend/venv/bin/python" -m pip install --disable-pip-version-check -r "$app_root/backend/requirements.txt"

if [[ ! -e "$config_root/api.env" ]]; then
  umask 077
  admin_key="$(openssl rand -hex 32)"
  ip_salt="$(openssl rand -hex 32)"
  printf '%s\n' \
    "DATABASE_PATH=$data_root/leads.db" \
    "BACKUP_DIR=$data_root/backups" \
    "IP_HASH_SALT=$ip_salt" \
    "ADMIN_API_KEY=$admin_key" \
    'ALLOWED_ORIGINS=' \
    'TELEGRAM_BOT_TOKEN=' \
    'TELEGRAM_CHAT_ID=' \
    'TELEGRAM_CHAT_IDS=' \
    'META_PIXEL_ID=' \
    'META_ACCESS_TOKEN=' \
    'META_API_VERSION=' > "$config_root/api.env"
fi

if [[ ! -e "$config_root/meta.env" ]]; then
  install -o root -g root -m 0600 "$app_root/automation/.env.example" "$config_root/meta.env"
fi
if ! grep -q '^META_ACCOUNT_CURRENCY=' "$config_root/meta.env"; then
  printf '%s\n' 'META_ACCOUNT_CURRENCY=USD' >> "$config_root/meta.env"
fi

install -d -o traffic-models -g traffic-models -m 0750 "$app_root/automation/data"
chown -R root:root "$app_root/backend" "$app_root/automation"
chown -R traffic-models:traffic-models "$app_root/automation/data"
chmod 0600 "$config_root/api.env" "$config_root/meta.env"

install -o root -g root -m 0644 "$app_root/backend/systemd/traffic-models-api.service" /etc/systemd/system/traffic-models-api.service
install -o root -g root -m 0644 "$app_root/backend/systemd/traffic-models-backup.service" /etc/systemd/system/traffic-models-backup.service
install -o root -g root -m 0644 "$app_root/backend/systemd/traffic-models-backup.timer" /etc/systemd/system/traffic-models-backup.timer
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-meta-review.service" /etc/systemd/system/traffic-models-meta-review.service
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-meta-review.timer" /etc/systemd/system/traffic-models-meta-review.timer
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-meta-token-check.service" /etc/systemd/system/traffic-models-meta-token-check.service
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-meta-token-check.timer" /etc/systemd/system/traffic-models-meta-token-check.timer
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-stats-bot.service" /etc/systemd/system/traffic-models-stats-bot.service
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-stats-report.service" /etc/systemd/system/traffic-models-stats-report.service
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-stats-report.timer" /etc/systemd/system/traffic-models-stats-report.timer
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-delivery-pump.service" /etc/systemd/system/traffic-models-delivery-pump.service
install -o root -g root -m 0644 "$app_root/automation/systemd/traffic-models-delivery-pump.timer" /etc/systemd/system/traffic-models-delivery-pump.timer
install -o root -g root -m 0644 "$app_root/backend/nginx/traffic-models.conf" /etc/nginx/sites-available/traffic-models

systemctl daemon-reload
systemctl enable traffic-models-api.service
systemctl restart traffic-models-api.service
systemctl enable --now traffic-models-backup.timer

for _ in {1..20}; do
  if curl --fail --silent http://127.0.0.1:8787/api/health >/dev/null; then
    break
  fi
  sleep 1
done
curl --fail --silent --show-error http://127.0.0.1:8787/api/health >/dev/null

systemctl start traffic-models-backup.service

# Intentionally do not enable Nginx, DNS, Meta review, or Telegram statistics
# or delivery retry services here. They require live credentials and an explicit activation step.
nginx -t
curl --fail --silent --show-error http://127.0.0.1:8787/api/health
