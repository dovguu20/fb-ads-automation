# Europe Agency — Facebook Ads Automation

Передача Claude Code, 2026-12-04. Почніть з `prompts/CLAUDE-HANDOFF.md` і `docs/СТАН.md`.
Джерело: локальний TRAFFIC MODELS. Реклама й production під час передачі не змінювалися.

## Встановлення на новій машині

Потрібні Git, Node >=22.13 (перевірено Node 22+), npm, Python >=3.11. Доступ GitHub dovguu20 до приватного репозиторію.

```sh
git clone https://github.com/dovguu20/fb-ads-automation.git
cd fb-ads-automation
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements-dev.txt
npm --prefix site ci
npm --prefix creative/generator ci
npm --prefix integrations/byadsco-meta-ads-mcp ci
```

## Безпечні локальні перевірки

```sh
npm --prefix site test
npm --prefix site run lint
npm --prefix site run build
bash scripts/test-python.sh
npm --prefix integrations/byadsco-meta-ads-mcp test -- --run
npm --prefix integrations/byadsco-meta-ads-mcp run build
node examples/creatives/render-demo.mjs
python3 skills/imagegen/scripts/image_gen.py generate --model gpt-image-2 --prompt "Editorial creator workspace, black and pink, no text" --size 1024x1024 --out output/imagegen/demo.png --dry-run
```

`render-demo.mjs` створює PNG без ключів. `scripts/test-python.sh` дає тестам нову локальну SQLite БД та явні test values і вимикає зовнішні Telegram/Meta deliveries. Media-dependent Python тести очікують усі15 R08 файлів у вихідних шляхах: перед повним suite відновіть їх за docs/МЕДІА.md. Без медіа виконайте `bash scripts/test-python.sh --ignore=automation/tests/test_launch_manifest.py --ignore=automation/tests/test_round08_preflight_stdlib.py`. ImageGen dry-run перевіряє команду, але не генерує зображення. Живий API-виклик потребує OPENAI_API_KEY та окремого білінгу: приберіть `--dry-run` після налаштування ключа. Це переносний API-шлях, а не доказ історичної моделі Codex.

## Локальний сайт

Для Python-композицій і платної standalone Images API генерації додатково: `.venv/bin/pip install -r creative/requirements-render.txt`. Цей необов'язковий набір під час передачі не встановлювався; dry-run працює без нього. Скіл та скрипти містять prompts і правила форматів.

```sh
npm --prefix site run dev -- --host 127.0.0.1
```

Відкрийте http://localhost:3000/f/f1-b … /f/f5-b. Локальні API-форми потребують D1 schema та env; без них UI працює, а наскрізна доставка не доведена. Схема/міграції: `site/db/`, `site/drizzle/`. Не підключайте production D1 для локального smoke.

## Компоненти

- `site/`: React, TypeScript, Vinext/Vite, Cloudflare Worker + D1, Sites hosting.
- `automation/`: Meta reader/rules, paused previews, Telegram stats, durable delivery pump.
- `backend/`: альтернативний FastAPI/SQLite/VPS backend; це не активний Sites API.
- `integrations/byadsco-meta-ads-mcp/`: byadsco 3.5.0 з локальними guardrails.
- `creative/generator/`: Sharp/SVG та HTML/Python композиції; базові фото відновіть за `docs/МЕДІА.md`.
- `skills/`, `prompts/`, `memory/`, `evidence/`: контекст і відтворювані процедури.

Не копіюйте кореневий `.env.example` цілком у production: він є зведеним реєстром для кількох сервісів. Секрети — через власника, див. `docs/СЕКРЕТИ.md`.

## Гілки та історія

`main` — цілісна передача. `archive/site/*` і `archive/meta-mcp/*` — всі локальні гілки вихідних вкладених репозиторіїв. В архівних гілках дерево відповідає окремому компоненту, а не монорепозиторію. Теги мають відповідний prefix. Історія очищена від env/media/runtime; SHA могли змінитися. Карти SHA та списки refs — `docs/history/`.

## Публікація

Sites project ID збережено в `site/.openai/hosting.json`, домен models.voltquay.com. Репозиторій GitHub — передача джерел, не новий production remote. Sites доступ і D1 не переносяться автоматично. Читайте `docs/ЛЕНДИНГИ.md`, `skills/sites/SKILL.md`; helpers у `skills/sites-runtime/scripts/`. Реклама має окреме підтвердження власника перед публікацією/активацією.
