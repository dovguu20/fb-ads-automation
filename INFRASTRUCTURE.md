# Traffic Models — infrastructure

Verified: 2026-09-10 (Europe/Warsaw).

## Domain

- Domain: `voltquay.com`
- Registrar: Namecheap, Inc. (IANA 1068)
- Registered: 2026-08-18
- Expires: 2027-08-18
- Nameservers: `dns1.registrar-servers.com`, `dns2.registrar-servers.com`
- Root `voltquay.com`: no A/AAAA record yet
- `mail.voltquay.com`: A → `45.134.39.191`, HTTPS 200
- `models.voltquay.com`: CNAME → `custom-domains.chatgpt.site.`
- Sites ownership TXT records for `models.voltquay.com` are published.
- Custom-domain DNS and HTTPS are active as of the 2026-09-06 check.

## VPS

- Current VPS: `45.134.39.191`
- Provider/location from local operational records: LuxVPS, Frankfurt
- SSH: `root@45.134.39.191`, key-based login from this Mac works
- Hostname: `v70872`
- OS/kernel: Linux 6.8.0-137-generic x86_64
- Capacity at verification: 4 CPU, 15 GiB RAM (11 GiB available), 145 GiB disk (93 GiB free)
- Web entrypoint: nginx on ports 80/443
- Existing production workloads share this VPS; Traffic Models must use isolated paths, services, database, and nginx config.

## Installed Traffic Models backend

Verified live on 2026-09-10:

- Code: `/opt/traffic-models/backend` and `/opt/traffic-models/automation`
- Private configuration: `/etc/traffic-models` (`0600`, root-owned; secrets are not copied into this repository)
- Production lead database: Sites D1. The legacy SQLite database and backups remain under `/var/lib/traffic-models` as cold fallback data only.
- Legacy API service: `traffic-models-api.service`, enabled and active but bound privately and not used by production traffic.
- Bind address: `127.0.0.1:8787` only
- Health: `GET /api/health` returns success
- Database integrity: `ok`; synthetic test lead was removed; current lead count after test: `0`
- Backup timer: enabled and active, daily around 03:20 server time; first backup integrity: `ok`
- Prepared Nginx config: `/etc/nginx/sites-available/traffic-models`, not enabled
- D1 delivery pump: enabled every minute; authenticated endpoint verified with an empty queue.
- Meta token monitor: enabled daily; valid-token check and writable state database verified.
- Prepared Meta review and statistics units: installed but disabled.
- Telegram and Meta delivery credentials are configured through protected environment files; secret values are not copied into this repository.
- Public `models.voltquay.com` DNS and HTTPS are connected to the Europe Agency Sites deployment. Anonymous access and a production-path test lead were verified on 2026-09-06.

## Activation boundary

Do not enable the legacy Nginx site, activate a Meta mutation timer, create/activate campaigns, or spend money until the exact paused preview and paid launch are separately approved.

## Historical servers — do not use

- `144.172.109.33`: old Cloudzy VPS, documented as stopped/decommissioned
- `104.194.151.220`: old bot VPS, not the current shared production server

## Safety boundary

- Never store passwords, API tokens, Telegram credentials, Meta tokens, or private SSH key contents in this repository.
- Before deployment, create a backup and avoid modifying existing nginx sites or running services outside the Traffic Models namespace.
