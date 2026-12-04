# Traffic Models lead API

Standalone VPS service. It contains no landing page and can be connected to the jointly approved landing later.

## Endpoints

- `GET /api/health`
- `POST /api/leads`
- `GET /api/admin/leads` with bearer token
- `PATCH /api/admin/leads/{id}` with bearer token

## Guarantees

- 18+ server validation.
- Russia and Belarus rejected by the country allowlist.
- Six-hour Telegram duplicate guard.
- Optional hashed-IP rate limiting; raw IP is never stored.
- Telegram and Meta delivery failures do not lose the database record.
- WAL SQLite, daily backup timer, and an explicit retention command.
- No passwords or tokens in the repository.
