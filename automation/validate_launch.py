#!/usr/bin/env python3
"""Fail-closed validation for a launch manifest; never calls Meta or creates ads."""

from __future__ import annotations

import csv
import hashlib
import json
import re
import struct
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse


ROOT = Path(__file__).resolve().parent
EXPECTED_IDS = [f"C{index:02d}" for index in range(1, 16)]
EXPECTED_ASSETS = dict(zip(EXPECTED_IDS, [
    "EA-R08-01A.png", "EA-R08-01B.png", "EA-R08-01C.png",
    "EA-R08-02A.png", "EA-R08-02B.png", "EA-R08-02C.png",
    "EA-R08-03A.png", "EA-R08-03B.png", "EA-R08-03C.png",
    "EA-R08-04A.png", "EA-R08-04B.png", "EA-R08-04C.png",
    "EA-R08-05A.png", "EA-R08-05B.png", "EA-R08-05C.png",
]))


def png_dimensions(path: Path) -> tuple[int, int]:
    with path.open("rb") as handle:
        header = handle.read(24)
    if len(header) != 24 or header[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError(f"Not a valid PNG: {path}")
    return struct.unpack(">II", header[16:24])


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def validate(manifest_path: Path, blueprint_path: Path) -> dict[str, object]:
    with blueprint_path.open(encoding="utf-8") as handle:
        blueprint = json.load(handle)
    with manifest_path.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))

    errors: list[str] = []
    ids = [row.get("creative_id", "") for row in rows]
    if ids != EXPECTED_IDS:
        errors.append(f"creative ids must be exactly {EXPECTED_IDS}")
    if len(set(ids)) != len(ids):
        errors.append("creative ids must be unique")

    image_hashes = [row.get("image_hash", "") for row in rows]
    if any(not re.fullmatch(r"[0-9a-f]{32}", image_hash) for image_hash in image_hashes):
        errors.append("every row must have a 32-character lowercase Meta image_hash")
    if len(set(image_hashes)) != len(image_hashes):
        errors.append("image_hash values must be unique; placeholder reuse is forbidden")

    assets = [row.get("asset", "") for row in rows]
    if len(set(assets)) != len(assets):
        errors.append("asset paths must be unique; placeholder reuse is forbidden")

    total_budget = 0.0
    dimensions: set[tuple[int, int]] = set()
    asset_hashes: list[str] = []
    for row in rows:
        creative_id = row.get("creative_id", "missing")
        if row.get("status") != "PAUSED":
            errors.append(f"{creative_id}: status must be PAUSED")
        if row.get("country") != "UA" or row.get("language") != "ru":
            errors.append(f"{creative_id}: expected UA/ru")
        try:
            budget = float(row.get("daily_budget_usd", ""))
            total_budget += budget
            if budget != 3:
                errors.append(f"{creative_id}: daily budget must be USD 3")
        except ValueError:
            errors.append(f"{creative_id}: invalid daily budget")

        expected_campaign = f"EA_UA_{creative_id}_R08"
        if row.get("campaign_name") != expected_campaign:
            errors.append(f"{creative_id}: campaign name must be {expected_campaign}")
        expected_adset = f"EA_UA_{creative_id}_MANUAL"
        if row.get("adset_name") != expected_adset:
            errors.append(f"{creative_id}: ad set name must be {expected_adset}")
        expected_ad = f"EA_{creative_id}_9X16"
        if row.get("ad_name") != expected_ad:
            errors.append(f"{creative_id}: ad name must be {expected_ad}")
        expected_asset = EXPECTED_ASSETS.get(creative_id)
        if Path(row.get("asset", "")).name != expected_asset:
            errors.append(f"{creative_id}: asset must be {expected_asset}")
        url = urlparse(row.get("url", ""))
        query = parse_qs(url.query)
        if url.scheme != "https" or url.netloc != "models.voltquay.com" or url.path != "/go":
            errors.append(f"{creative_id}: invalid landing URL")
        expected_query = {
            "geo": ["UA"],
            "utm_source": ["meta"],
            "utm_medium": ["paid_social"],
            "utm_campaign": [expected_campaign],
            "utm_content": [creative_id],
            "utm_term": [row.get("direction", "").replace("-", "_")],
        }
        if query != expected_query:
            errors.append(f"{creative_id}: UTM values do not match campaign")

        asset = (manifest_path.parent / row.get("asset", "")).resolve()
        if not asset.is_file():
            errors.append(f"{creative_id}: missing asset {asset}")
            continue
        try:
            dimensions.add(png_dimensions(asset))
            asset_hashes.append(file_sha256(asset))
        except RuntimeError as error:
            errors.append(str(error))

    budget = blueprint.get("budget", {})
    tracking = blueprint.get("tracking", {})
    naming = blueprint.get("naming", {})
    expected_templates = {
        "campaign": "EA_UA_{CREATIVE_ID}_R08",
        "adset": "EA_UA_{CREATIVE_ID}_MANUAL",
        "ad": "EA_{CREATIVE_ID}_9X16",
    }
    if naming != expected_templates:
        errors.append("blueprint naming templates differ from the manifest")
    if tracking.get("campaign_manifest") != manifest_path.name:
        errors.append("blueprint points to another manifest")
    if budget.get("campaign_count") != 15 or budget.get("amount_per_campaign") != 3:
        errors.append("blueprint campaign count or unit budget differs from manifest")
    if float(budget.get("portfolio_total_per_day", 0)) != total_budget:
        errors.append("blueprint portfolio cap differs from manifest total")
    if dimensions != {(941, 1672)}:
        errors.append(f"all assets must be 941x1672 PNG; found {sorted(dimensions)}")
    if len(set(asset_hashes)) != len(asset_hashes):
        errors.append("asset file contents must be unique; placeholder reuse is forbidden")

    result = {
        "ok": not errors,
        "manifest": manifest_path.name,
        "rows": len(rows),
        "all_paused": all(row.get("status") == "PAUSED" for row in rows),
        "daily_budget_usd": total_budget,
        "unique_image_hashes": len(set(image_hashes)),
        "unique_asset_hashes": len(set(asset_hashes)),
        "asset_dimensions": [list(item) for item in sorted(dimensions)],
        "errors": errors,
    }
    if errors:
        raise RuntimeError(json.dumps(result, ensure_ascii=False))
    return result


def main() -> int:
    manifest = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "launch-round-08.csv"
    blueprint = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else ROOT / "campaign-blueprint.json"
    print(json.dumps(validate(manifest, blueprint), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(2)
