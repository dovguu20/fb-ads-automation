import csv
import subprocess
import sys
from pathlib import Path

import pytest

from create_paused_preview import (
    assert_ad_uses_creative,
    assert_creative_matches_manifest,
    create_or_resume,
)


ROOT = Path(__file__).resolve().parents[1]
with (ROOT / "launch-round-08.csv").open(newline="", encoding="utf-8") as handle:
    MANIFEST_ROWS = list(csv.DictReader(handle))


def creative_for(row):
    return {
        "id": f"meta-{row['creative_id']}",
        "name": f"{row['ad_name']}_CREATIVE",
        "object_story_spec": {
            "link_data": {
                "image_hash": row["image_hash"],
                "link": row["url"],
            }
        },
    }


@pytest.mark.parametrize("row", MANIFEST_ROWS, ids=lambda row: row["creative_id"])
def test_every_manifest_row_accepts_only_its_verified_binding(row):
    creative = creative_for(row)

    assert_creative_matches_manifest(row, row["image_hash"], creative)
    assert_ad_uses_creative(row, creative, {"creative": {"id": creative["id"]}})


@pytest.mark.parametrize("row", MANIFEST_ROWS[2:], ids=lambda row: row["creative_id"])
def test_c03_through_c15_reject_c01_placeholder_binding(row):
    c01 = MANIFEST_ROWS[0]
    reused = creative_for(c01)

    with pytest.raises(RuntimeError, match="placeholder reuse"):
        assert_creative_matches_manifest(row, c01["image_hash"], reused)


def test_wrong_manifest_url_is_rejected():
    row = MANIFEST_ROWS[2]
    creative = creative_for(row)
    creative["object_story_spec"]["link_data"]["link"] = MANIFEST_ROWS[0]["url"]

    with pytest.raises(RuntimeError, match="URL/UTM does not match"):
        assert_creative_matches_manifest(row, row["image_hash"], creative)


def test_ad_must_reference_the_verified_creative():
    row = MANIFEST_ROWS[2]
    creative = creative_for(row)

    with pytest.raises(RuntimeError, match="placeholder reuse"):
        assert_ad_uses_creative(row, creative, {"creative": {"id": "meta-C01"}})


class ExistingObjectsAPI:
    def __init__(self, row, creative, ad=None):
        self.row = row
        self.creative = creative
        self.ad = ad

    def exact(self, edge, name, fields):
        if edge.endswith("/campaigns"):
            return {
                "id": "campaign",
                "name": name,
                "configured_status": "PAUSED",
                "objective": "OUTCOME_LEADS",
                "special_ad_categories": ["EMPLOYMENT"],
            }
        if edge.endswith("/adsets"):
            return {
                "id": "adset",
                "name": name,
                "configured_status": "PAUSED",
                "daily_budget": "300",
                "targeting": {"targeting_automation": {"advantage_audience": 0}},
            }
        if edge.endswith("/adcreatives"):
            return self.creative
        if edge.endswith("/ads"):
            if self.ad is None:
                pytest.fail("An ad lookup must not happen after creative validation fails")
            return self.ad
        raise AssertionError(edge)

    def list_edge(self, edge, fields):
        return [{"name": Path(self.row["asset"]).name, "hash": self.row["image_hash"]}]

    def request(self, *args, **kwargs):
        pytest.fail("No object should be created while resuming existing objects")


def test_resume_fails_before_ad_when_existing_creative_reuses_c01():
    row = dict(MANIFEST_ROWS[2])
    row["resolved_asset"] = str((ROOT / row["asset"]).resolve())
    c01_creative = creative_for(MANIFEST_ROWS[0])

    with pytest.raises(RuntimeError, match="creative image_hash does not match"):
        create_or_resume(ExistingObjectsAPI(row, c01_creative), row)


def test_resume_rejects_ad_bound_to_a_different_creative():
    row = dict(MANIFEST_ROWS[2])
    row["resolved_asset"] = str((ROOT / row["asset"]).resolve())
    correct_creative = creative_for(row)
    reused_ad = {
        "id": "ad-C03",
        "name": row["ad_name"],
        "configured_status": "PAUSED",
        "creative": {"id": "meta-C01"},
    }

    with pytest.raises(RuntimeError, match="ad is not bound to its verified creative"):
        create_or_resume(ExistingObjectsAPI(row, correct_creative, reused_ad), row)


def test_cli_has_no_implicit_c01_placeholder():
    result = subprocess.run(
        [sys.executable, str(ROOT / "create_paused_preview.py")],
        capture_output=True,
        text=True,
        check=False,
    )

    assert result.returncode == 2
    assert "--creative-id" in result.stderr
    assert "required" in result.stderr
