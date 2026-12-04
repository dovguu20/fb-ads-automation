#!/usr/bin/env python3
"""Create exactly one resumable, fully PAUSED Meta campaign preview.

The script is read-only unless --execute is supplied. It is intentionally
limited to one row from the validated Round 08 launch manifest.
"""

from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from meta_token_manager import get_token
from validate_launch import validate


ROOT = Path(__file__).resolve().parent
PROJECT_ROOT = ROOT.parent
MANIFEST = ROOT / "launch-round-08.csv"
BLUEPRINT = ROOT / "campaign-blueprint.json"
ACTION_LOG = ROOT / "data" / "paused-preview-actions.jsonl"
API_VERSION = os.environ.get("META_API_VERSION", "v26.0")
AD_ACCOUNT_ID = os.environ.get("META_AD_ACCOUNT_ID", "333990228720844").removeprefix("act_")
PAGE_ID = os.environ.get("META_PAGE_ID", "1306928659165439")
INSTAGRAM_USER_ID = os.environ.get("META_INSTAGRAM_USER_ID", "17841430166454214")
PIXEL_ID = os.environ.get("META_PIXEL_ID", "3987509884878976")
EXPECTED_STATUS = "PAUSED"
EXPECTED_DAILY_BUDGET_CENTS = 300


def fail(message: str) -> None:
    raise RuntimeError(message)


def log_action(action: str, object_type: str, object_id: str, name: str) -> None:
    ACTION_LOG.parent.mkdir(parents=True, exist_ok=True)
    row = {
        "at": datetime.now(timezone.utc).isoformat(),
        "action": action,
        "object_type": object_type,
        "object_id": object_id,
        "name": name,
        "status": EXPECTED_STATUS,
    }
    with ACTION_LOG.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(row, ensure_ascii=False) + "\n")


class GraphAPI:
    def __init__(self) -> None:
        if not API_VERSION.startswith("v"):
            fail("META_API_VERSION must start with v")
        if not all(value.isdigit() for value in (AD_ACCOUNT_ID, PAGE_ID, INSTAGRAM_USER_ID, PIXEL_ID)):
            fail("Meta account, Page, Instagram and Pixel IDs must be numeric")
        self.base = f"https://graph.facebook.com/{API_VERSION}"
        self.token = get_token()

    def request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
        *,
        file_path: Path | None = None,
    ) -> dict[str, Any]:
        values = {**(params or {}), "access_token": self.token}
        url = f"{self.base}/{path.lstrip('/')}"
        headers = {"User-Agent": "EuropeAgency-PausedPreview/1.0"}
        data: bytes | None = None

        if method == "GET":
            url += "?" + urllib.parse.urlencode(values)
        elif file_path is None:
            data = urllib.parse.urlencode(values).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        else:
            boundary = f"----EuropeAgency{uuid.uuid4().hex}"
            parts: list[bytes] = []
            for key, value in values.items():
                parts.extend([
                    f"--{boundary}\r\n".encode(),
                    f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode(),
                    str(value).encode(),
                    b"\r\n",
                ])
            mime = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
            parts.extend([
                f"--{boundary}\r\n".encode(),
                (
                    f'Content-Disposition: form-data; name="filename"; '
                    f'filename="{file_path.name}"\r\n'
                ).encode(),
                f"Content-Type: {mime}\r\n\r\n".encode(),
                file_path.read_bytes(),
                b"\r\n",
                f"--{boundary}--\r\n".encode(),
            ])
            data = b"".join(parts)
            headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"

        request = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                result = json.load(response)
            # Meta sometimes answers HTTP 200 with an error body (e.g. account checkpoint, code 31).
            if isinstance(result, dict) and "error" in result:
                fail(f"Meta API error 200: {json.dumps(result['error'], ensure_ascii=False)[:2000]}")
            return result
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")[:2000]
            fail(f"Meta API error {exc.code}: {detail}")
        except urllib.error.URLError as exc:
            fail(f"Meta API network error: {exc.reason}")

    def list_edge(self, edge: str, fields: str) -> list[dict[str, Any]]:
        result = self.request("GET", edge, {"fields": fields, "limit": 200})
        return list(result.get("data", []))

    def exact(self, edge: str, name: str, fields: str) -> dict[str, Any] | None:
        matches = [item for item in self.list_edge(edge, fields) if item.get("name") == name]
        if len(matches) > 1:
            fail(f"Refusing ambiguous duplicate name: {name}")
        return matches[0] if matches else None


def manifest_row(creative_id: str) -> dict[str, str]:
    validate(MANIFEST, BLUEPRINT)
    with MANIFEST.open(newline="", encoding="utf-8") as handle:
        rows = [row for row in csv.DictReader(handle) if row["creative_id"] == creative_id]
    if len(rows) != 1:
        fail(f"Expected exactly one manifest row for {creative_id}")
    row = rows[0]
    if row["status"] != EXPECTED_STATUS or float(row["daily_budget_usd"]) != 3:
        fail("Manifest row must be PAUSED at USD 3/day")
    asset = (ROOT / row["asset"]).resolve()
    if PROJECT_ROOT not in asset.parents or not asset.is_file():
        fail("Creative asset is missing or outside the project")
    row["resolved_asset"] = str(asset)
    return row


def apply_generation(row: dict[str, str], generation: str) -> dict[str, str]:
    """Return an isolated review generation with matching UTM attribution."""
    generation = generation.strip().upper()
    if not generation:
        return row
    if not re.fullmatch(r"[A-Z0-9_-]{1,24}", generation):
        fail("Generation must contain only A-Z, 0-9, underscore or hyphen")
    updated = dict(row)
    suffix = f"_{generation}"
    for key in ("campaign_name", "adset_name", "ad_name"):
        updated[key] = f"{updated[key]}{suffix}"
    parsed = urllib.parse.urlsplit(updated["url"])
    query = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
    query = [
        (key, updated["campaign_name"] if key == "utm_campaign" else value)
        for key, value in query
    ]
    updated["url"] = urllib.parse.urlunsplit(
        (parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(query), parsed.fragment)
    )
    return updated


def assert_paused(item: dict[str, Any], label: str) -> None:
    status = item.get("configured_status") or item.get("status")
    if status != EXPECTED_STATUS:
        fail(f"{label} is not PAUSED; refusing to continue")


def assert_selected_image(row: dict[str, str], image_hash: str) -> None:
    expected = row["image_hash"]
    if image_hash != expected:
        fail(
            f"{row['creative_id']}: image hash {image_hash!r} does not match "
            f"manifest hash {expected!r}; refusing placeholder reuse"
        )


def assert_creative_matches_manifest(
    row: dict[str, str],
    image_hash: str,
    creative: dict[str, Any],
) -> None:
    assert_selected_image(row, image_hash)
    story = creative.get("object_story_spec")
    link_data = story.get("link_data") if isinstance(story, dict) else None
    if not isinstance(link_data, dict):
        fail(f"{row['creative_id']}: creative has no verifiable link_data")
    if link_data.get("image_hash") != row["image_hash"]:
        fail(
            f"{row['creative_id']}: creative image_hash does not match the manifest; "
            "refusing placeholder reuse"
        )
    if link_data.get("link") != row["url"]:
        fail(f"{row['creative_id']}: creative URL/UTM does not match the manifest")


def assert_ad_uses_creative(
    row: dict[str, str],
    creative: dict[str, Any],
    ad: dict[str, Any],
) -> None:
    selected = ad.get("creative")
    selected_id = selected.get("id") if isinstance(selected, dict) else selected
    if not creative.get("id") or selected_id != creative["id"]:
        fail(
            f"{row['creative_id']}: ad is not bound to its verified creative; "
            "refusing placeholder reuse"
        )


def create_or_resume(
    api: GraphAPI,
    row: dict[str, str],
    *,
    prepare_only: bool = False,
) -> dict[str, Any]:
    account = f"act_{AD_ACCOUNT_ID}"
    campaign_name = row["campaign_name"]
    adset_name = row["adset_name"]
    ad_name = row["ad_name"]
    creative_name = f"{ad_name}_CREATIVE"

    campaign = api.exact(
        f"{account}/campaigns",
        campaign_name,
        "id,name,configured_status,effective_status,objective,special_ad_categories",
    )
    if campaign is None:
        created = api.request("POST", f"{account}/campaigns", {
            "name": campaign_name,
            "objective": "OUTCOME_LEADS",
            "buying_type": "AUCTION",
            "status": EXPECTED_STATUS,
            "is_adset_budget_sharing_enabled": "false",
            "special_ad_categories": json.dumps(["EMPLOYMENT"]),
            "special_ad_category_country": json.dumps(["UA"]),
        })
        campaign = api.request("GET", created["id"], {
            "fields": "id,name,configured_status,effective_status,objective,special_ad_categories",
        })
        log_action("create", "campaign", campaign["id"], campaign_name)
    assert_paused(campaign, "campaign")
    if campaign.get("objective") != "OUTCOME_LEADS":
        fail("Existing campaign has the wrong objective")
    if "EMPLOYMENT" not in (campaign.get("special_ad_categories") or []):
        fail("Existing campaign is missing the Employment special-ad classification")

    adset = api.exact(
        f"{campaign['id']}/adsets",
        adset_name,
        "id,name,configured_status,effective_status,daily_budget,targeting,promoted_object",
    )
    if adset is None:
        created = api.request("POST", f"{account}/adsets", {
            "name": adset_name,
            "campaign_id": campaign["id"],
            "daily_budget": str(EXPECTED_DAILY_BUDGET_CENTS),
            "billing_event": "IMPRESSIONS",
            "optimization_goal": "OFFSITE_CONVERSIONS",
            "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
            "promoted_object": json.dumps({
                "pixel_id": PIXEL_ID,
                "custom_event_type": "LEAD",
            }),
            "targeting": json.dumps({
                "geo_locations": {"countries": [row["country"]]},
                "targeting_automation": {"advantage_audience": 0},
                "publisher_platforms": ["instagram"],
                "instagram_positions": ["story", "reels"],
            }),
            "status": EXPECTED_STATUS,
        })
        adset = api.request("GET", created["id"], {
            "fields": "id,name,configured_status,effective_status,daily_budget,targeting,promoted_object",
        })
        log_action("create", "adset", adset["id"], adset_name)
    assert_paused(adset, "ad set")
    if int(adset.get("daily_budget") or 0) != EXPECTED_DAILY_BUDGET_CENTS:
        fail("Existing ad set has the wrong daily budget")
    targeting_automation = (adset.get("targeting") or {}).get("targeting_automation") or {}
    if int(targeting_automation.get("advantage_audience", 1)) != 0:
        fail("Existing ad set has Advantage Audience enabled")

    image_name = Path(row["resolved_asset"]).name
    image_matches = [
        item
        for item in api.list_edge(f"{account}/adimages", "hash,name,status")
        if item.get("name") == image_name
    ]
    if len(image_matches) > 1:
        fail(f"Refusing ambiguous duplicate image name: {image_name}")
    image_hash = image_matches[0].get("hash") if image_matches else None
    if not image_hash:
        uploaded = api.request(
            "POST",
            f"{account}/adimages",
            file_path=Path(row["resolved_asset"]),
        )
        images = uploaded.get("images") or {}
        image = next(iter(images.values()), None)
        image_hash = (image or {}).get("hash")
        if not image_hash:
            fail("Meta did not return an image hash")
        log_action("upload", "image", image_hash, image_name)
    assert_selected_image(row, image_hash)

    if prepare_only:
        return {
            "ok": True,
            "mode": "prepared_shell_and_media",
            "creative_id": row["creative_id"],
            "campaign": campaign,
            "adset": adset,
            "image": {"name": image_name, "hash": image_hash},
            "ad_complete": False,
            "binding_verified": False,
            "all_paused": True,
            "spend_started": False,
        }

    creative = api.exact(
        f"{account}/adcreatives",
        creative_name,
        "id,name,status,thumbnail_url,image_hash,object_story_spec",
    )
    if creative is None:
        created = api.request("POST", f"{account}/adcreatives", {
            "name": creative_name,
            "object_story_spec": json.dumps({
                "page_id": PAGE_ID,
                "instagram_user_id": INSTAGRAM_USER_ID,
                "link_data": {
                    "image_hash": image_hash,
                    "link": row["url"],
                    "message": (
                        "Создавай контент. Зарабатывай на Онлике. "
                        "Оставь короткую заявку — менеджер расскажет детали в Телеграме."
                    ),
                    "name": "Создавай контент с Europe Agency",
                    "call_to_action": {
                        "type": "SEE_DETAILS",
                    },
                },
            }, ensure_ascii=False),
            "degrees_of_freedom_spec": json.dumps({
                "creative_features_spec": {
                    "standard_enhancements": {"enroll_status": "OPT_OUT"},
                },
            }),
        })
        creative = api.request("GET", created["id"], {
            "fields": "id,name,status,thumbnail_url,image_hash,object_story_spec",
        })
        log_action("create", "creative", creative["id"], creative_name)
    assert_creative_matches_manifest(row, image_hash, creative)

    ad = api.exact(
        f"{adset['id']}/ads",
        ad_name,
        "id,name,configured_status,effective_status,creative",
    )
    if ad is None:
        created = api.request("POST", f"{account}/ads", {
            "name": ad_name,
            "adset_id": adset["id"],
            "creative": json.dumps({"creative_id": creative["id"]}),
            "status": EXPECTED_STATUS,
        })
        ad = api.request("GET", created["id"], {
            "fields": "id,name,configured_status,effective_status,creative",
        })
        log_action("create", "ad", ad["id"], ad_name)
    assert_paused(ad, "ad")
    assert_ad_uses_creative(row, creative, ad)

    return {
        "ok": True,
        "creative_id": row["creative_id"],
        "campaign": campaign,
        "adset": adset,
        "creative": creative,
        "ad": ad,
        "verified_binding": {
            "image_hash": row["image_hash"],
            "url": row["url"],
            "meta_creative_id": creative["id"],
        },
        "ad_complete": True,
        "binding_verified": True,
        "placements": ["instagram_story", "instagram_reels"],
        "daily_budget_usd": 3,
        "all_paused": True,
        "spend_started": False,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--creative-id",
        required=True,
        choices=[f"C{i:02d}" for i in range(1, 16)],
        help="Required Round 08 manifest ID; there is no implicit C01 placeholder.",
    )
    parser.add_argument(
        "--generation",
        default="",
        help="Optional isolated review suffix, for example REVIEW2",
    )
    parser.add_argument("--execute", action="store_true")
    parser.add_argument(
        "--prepare-only",
        action="store_true",
        help="Create or resume the PAUSED campaign/ad set and upload media, but do not create an ad creative or ad.",
    )
    args = parser.parse_args()
    row = apply_generation(manifest_row(args.creative_id), args.generation)

    plan = {
        "creative_id": row["creative_id"],
        "campaign_name": row["campaign_name"],
        "adset_name": row["adset_name"],
        "ad_name": row["ad_name"],
        "asset": Path(row["resolved_asset"]).name,
        "image_hash": row["image_hash"],
        "country": row["country"],
        "daily_budget_usd": 3,
        "status": EXPECTED_STATUS,
        "placements": ["instagram_story", "instagram_reels"],
        "special_ad_category": "EMPLOYMENT",
        "landing_url": row["url"],
    }
    if not args.execute:
        print(json.dumps({"ok": True, "mode": "plan", "plan": plan}, ensure_ascii=False, indent=2))
        return 0

    result = create_or_resume(GraphAPI(), row, prepare_only=args.prepare_only)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(2)
