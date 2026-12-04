import csv
import json
import shutil
from pathlib import Path

import pytest

from validate_launch import validate


ROOT = Path(__file__).resolve().parents[1]


def test_round_08_manifest_is_complete_paused_and_asset_backed():
    result = validate(ROOT / "launch-round-08.csv", ROOT / "campaign-blueprint.json")
    assert result["ok"] is True
    assert result["rows"] == 15
    assert result["all_paused"] is True
    assert result["daily_budget_usd"] == 45
    assert result["unique_image_hashes"] == 15
    assert result["unique_asset_hashes"] == 15
    assert result["asset_dimensions"] == [[941, 1672]]


def invalid_manifest(tmp_path: Path, change) -> tuple[Path, Path]:
    source_manifest = ROOT / "launch-round-08.csv"
    with source_manifest.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        rows = list(reader)
        fieldnames = reader.fieldnames
    for row in rows:
        row["asset"] = str((ROOT / row["asset"]).resolve())
    change(rows)

    manifest = tmp_path / "launch-round-08-test.csv"
    with manifest.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    blueprint_data = json.loads((ROOT / "campaign-blueprint.json").read_text(encoding="utf-8"))
    blueprint_data["tracking"]["campaign_manifest"] = manifest.name
    blueprint = tmp_path / "campaign-blueprint.json"
    blueprint.write_text(json.dumps(blueprint_data), encoding="utf-8")
    return manifest, blueprint


def test_manifest_rejects_reused_placeholder_image_hash(tmp_path):
    manifest, blueprint = invalid_manifest(
        tmp_path,
        lambda rows: rows[1].__setitem__("image_hash", rows[0]["image_hash"]),
    )

    with pytest.raises(RuntimeError, match="placeholder reuse is forbidden"):
        validate(manifest, blueprint)


def test_manifest_rejects_utm_drift(tmp_path):
    manifest, blueprint = invalid_manifest(
        tmp_path,
        lambda rows: rows[2].__setitem__("url", rows[0]["url"]),
    )

    with pytest.raises(RuntimeError, match="UTM values do not match campaign"):
        validate(manifest, blueprint)


def test_manifest_rejects_duplicate_asset_bytes_under_another_filename(tmp_path):
    duplicate = tmp_path / "not-c01-placeholder.png"
    shutil.copyfile(
        ROOT.parent / "creative_prototypes/round-08/output/EA-R08-01A.png",
        duplicate,
    )
    manifest, blueprint = invalid_manifest(
        tmp_path,
        lambda rows: rows[1].__setitem__("asset", str(duplicate)),
    )

    with pytest.raises(RuntimeError, match="asset file contents must be unique"):
        validate(manifest, blueprint)


def test_manifest_rejects_assets_swapped_between_creative_ids(tmp_path):
    def swap_first_two(rows):
        rows[0]["asset"], rows[1]["asset"] = rows[1]["asset"], rows[0]["asset"]

    manifest, blueprint = invalid_manifest(tmp_path, swap_first_two)

    with pytest.raises(RuntimeError, match="C01: asset must be EA-R08-01A.png"):
        validate(manifest, blueprint)
