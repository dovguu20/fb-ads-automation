#!/usr/bin/env python3
"""One-command local Round 08 check and visual review sheet; never calls Meta."""

from __future__ import annotations

import csv
import html
import json

from validate_launch import ROOT, validate


MANIFEST = ROOT / "launch-round-08.csv"
BLUEPRINT = ROOT / "campaign-blueprint.json"
OUTPUT = ROOT / "round08-review.html"


def render_html(rows: list[dict[str, str]], summary: dict[str, object]) -> str:
    cards = []
    for row in rows:
        asset = (MANIFEST.parent / row["asset"]).resolve()
        fields = "".join(
            f'<label>{html.escape(label)}<input readonly value="{html.escape(row[key], quote=True)}"></label>'
            for label, key in (
                ("Campaign", "campaign_name"),
                ("Ad set", "adset_name"),
                ("Ad", "ad_name"),
                ("Destination / UTM", "url"),
                ("Manifest image hash", "image_hash"),
            )
        )
        cards.append(
            f'<article id="{html.escape(row["creative_id"], quote=True)}">'
            f'<img src="{html.escape(asset.as_uri(), quote=True)}" alt="{html.escape(row["creative_id"])} creative">'
            '<div class="details">'
            f'<h2>{html.escape(row["creative_id"])} · {html.escape(row["direction"])}</h2>'
            f'<p>{html.escape(asset.name)} · {html.escape(row["country"])} / '
            f'{html.escape(row["language"])} · USD {html.escape(row["daily_budget_usd"])} / day '
            f'· <strong>{html.escape(row["status"])}</strong></p>'
            f'{fields}</div></article>'
        )
    return """<!doctype html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Round 08 — local review</title>
<style>
body{font:16px system-ui,sans-serif;background:#f5f7fa;color:#18242c;margin:0 auto;padding:24px;max-width:1450px}
h1{margin:0 0 8px}.notice{background:#fff5dd;border-left:5px solid #db9200;padding:16px;margin:18px 0}
.stats{font-weight:700;margin-bottom:18px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(440px,1fr));gap:18px}
article{display:flex;gap:18px;background:#fff;border:1px solid #dce2e7;border-radius:12px;padding:14px}
article img{width:150px;height:267px;object-fit:contain;background:#e9edf1}.details{min-width:0;flex:1}
h2{font-size:20px;margin:0 0 6px}p{margin:0 0 10px;color:#53626d}label{display:block;font-size:12px;font-weight:700;margin:7px 0}
input{box-sizing:border-box;width:100%;padding:7px;border:1px solid #cbd4da;border-radius:5px;background:#fafbfc;color:#18242c}
@media(max-width:600px){body{padding:12px}.grid{display:block}article{margin:12px 0}article img{width:100px;height:178px}}
</style></head><body>
<h1>Round 08 · 15 кампаній / 15 різних креативів</h1>
<p class="stats">Локальний preflight: """ + html.escape(str(summary["rows"])) + """ рядків · """ + html.escape(str(summary["unique_asset_hashes"])) + """ різних PNG · USD """ + html.escape(str(summary["daily_budget_usd"])) + """/день лише після ручного ввімкнення</p>
<div class="notice">Це локальний план, не доказ наявності чернеток або публікації в Meta. Перед публікацією: у Review рівно 15 кампаній / 15 груп / 15 оголошень, без зайвих чернеток, усі OFF. Для кожного C01–C15 звірити саме його зображення та URL. Публікація й увімкнення — окремі дії з погодженням власника.</div>
<main class="grid">""" + "\n".join(cards) + """</main></body></html>\n"""


def main() -> int:
    summary = validate(MANIFEST, BLUEPRINT)
    with MANIFEST.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    OUTPUT.write_text(render_html(rows, summary), encoding="utf-8")
    print(json.dumps({"preflight": "PASS", "rows": len(rows), "all_paused": summary["all_paused"],
                      "unique_creatives": summary["unique_asset_hashes"], "review_sheet": str(OUTPUT)},
                     ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(f"PREFLIGHT FAIL: {error}")
        raise SystemExit(2)
