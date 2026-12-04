"""Standalone preflight checks runnable with Python's standard unittest."""

import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from round08_preflight import BLUEPRINT, MANIFEST, render_html  # noqa: E402
from validate_launch import validate  # noqa: E402


class Round08PreflightTests(unittest.TestCase):
    def test_review_sheet_contains_all_distinct_rows(self):
        summary = validate(MANIFEST, BLUEPRINT)
        with MANIFEST.open(newline="", encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle))
        page = render_html(rows, summary)

        self.assertEqual(page.count('<article id="'), 15)
        for row in rows:
            self.assertIn(f'<article id="{row["creative_id"]}">', page)
            self.assertIn(row["campaign_name"], page)
            self.assertIn(row["image_hash"], page)
            self.assertIn(Path(row["asset"]).name, page)
        self.assertIn("не доказ наявності чернеток", page)

    def test_old_double_c_blueprint_template_is_rejected(self):
        blueprint = json.loads(BLUEPRINT.read_text(encoding="utf-8"))
        blueprint["naming"]["campaign"] = "EA_UA_C{CREATIVE_ID}_R08"
        with tempfile.TemporaryDirectory() as directory:
            candidate = Path(directory) / "campaign-blueprint.json"
            candidate.write_text(json.dumps(blueprint), encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "blueprint naming templates differ"):
                validate(MANIFEST, candidate)

    def test_review_sheet_escapes_untrusted_text(self):
        with MANIFEST.open(newline="", encoding="utf-8") as handle:
            row = next(csv.DictReader(handle))
        row["direction"] = "<script>bad()</script>"
        page = render_html([row], {"rows": 1, "unique_asset_hashes": 1, "daily_budget_usd": 3})
        self.assertNotIn("<script>bad()</script>", page)
        self.assertIn("&lt;script&gt;bad()&lt;/script&gt;", page)


if __name__ == "__main__":
    unittest.main()
