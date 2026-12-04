#!/usr/bin/env python3
"""Create the Round 10 campaign shells (campaign + ad set) and upload images, all PAUSED.

Settings copy Round 08 (EA_UA_C06_R08) exactly, with the owner's changes from
2026-09-18/21: USD 2/day per ad set, audience UA + PL, Ukrainian + Russian
locales, no Audience Network. Ads themselves are created separately.

Dry run by default; --execute writes to Meta. Re-running is safe: objects are
looked up by exact name first, so nothing is duplicated.
"""

from __future__ import annotations

import argparse
import json
import shutil
import tempfile
from pathlib import Path

from create_paused_preview import GraphAPI, PIXEL_ID, AD_ACCOUNT_ID, fail, log_action

ROOT = Path(__file__).resolve().parent
ROUNDS = {"10": ROOT.parent / "creative_prototypes" / "round-10", "11": ROOT.parent / "creative_prototypes" / "round-11"}
DAILY_BUDGET_CENTS = 200
# Owner marks each new launch with an emoji so it stands out in Ads Manager (22.09.2026).
PREFIX = {"11": "🆕 "}

TARGETING = {
    "age_min": 18,
    "age_max": 30,
    "genders": [2],
    "geo_locations": {"countries": ["UA", "PL"], "location_types": ["frequently_in", "home", "recent"]},
    "locales": [52, 17],  # Ukrainian, Russian
    "publisher_platforms": ["facebook", "instagram"],  # no Audience Network (owner, 2026-09-18)
    "targeting_automation": {"advantage_audience": 0},
}
ATTRIBUTION = [
    {"event_type": "CLICK_THROUGH", "window_days": 7},
    {"event_type": "VIEW_THROUGH", "window_days": 1},
    {"event_type": "ENGAGED_VIDEO_VIEW", "window_days": 1},
]
# EU (Poland) targeting requires Digital Services Act transparency fields.
DSA = {"dsa_beneficiary": "Europe Agency", "dsa_payor": "Europe Agency"}


def names(row: dict, prefix: str = "") -> dict:
    rid = row["id"]  # e.g. R10-01
    slug = row["name"][len(rid) + 1:]
    return {
        "campaign": f"{prefix}EA_UAPL_{rid}_{slug}",
        "adset": f"{prefix}EA_UAPL_{rid}_MANUAL",
        "ad": f"{prefix}EA_{rid}_9X16",
        "image_tall": f"{row['name']}_9x16.png",
        "image_feed": f"{row['name']}_4x5.png",
    }


def upload(api: GraphAPI, account: str, source: Path, name: str, existing: dict) -> str:
    if name in existing:
        return existing[name]
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / name
        shutil.copyfile(source, target)
        result = api.request("POST", f"{account}/adimages", file_path=target)
    image = next(iter((result.get("images") or {}).values()), None) or {}
    if not image.get("hash"):
        fail(f"Meta returned no hash for {name}")
    log_action("upload", "image", image["hash"], name)
    return image["hash"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--round", choices=sorted(ROUNDS), default="10")
    parser.add_argument("--only", nargs="*", help="creative ids, e.g. R11-09")
    args = parser.parse_args()
    ROUND = ROUNDS[args.round]
    STATE = ROOT / "data" / f"round{args.round}-state.json"

    manifest = json.loads((ROUND / "manifest.json").read_text())
    if len(manifest) != 9:
        fail(f"expected 9 creatives, found {len(manifest)}")
    if args.only:
        manifest = [m for m in manifest if m["id"] in args.only]
    account = f"act_{AD_ACCOUNT_ID}"
    api = GraphAPI()

    campaigns = {c["name"]: c for c in api.list_edge(f"{account}/campaigns", "id,name,status,effective_status")}
    adsets = {a["name"]: a for a in api.list_edge(f"{account}/adsets", "id,name,status,campaign_id,daily_budget")}
    images = {i["name"]: i["hash"] for i in api.list_edge(f"{account}/adimages", "hash,name") if i.get("name")}

    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    ids = {m["id"] for m in manifest}
    for row in manifest:
        n = names(row, PREFIX.get(args.round, ""))
        entry = state.setdefault(row["id"], {"names": n})
        print(f"{row['id']}: campaign={n['campaign']} adset={n['adset']}")
        if not args.execute:
            continue

        entry["image_tall"] = upload(api, account, ROUND / row["tall"], n["image_tall"], images)
        entry["image_feed"] = upload(api, account, ROUND / row["feed"], n["image_feed"], images)

        campaign = campaigns.get(n["campaign"])
        if not campaign:
            campaign = api.request("POST", f"{account}/campaigns", {
                "name": n["campaign"],
                "objective": "OUTCOME_LEADS",
                "buying_type": "AUCTION",
                "special_ad_categories": json.dumps([]),
                "is_adset_budget_sharing_enabled": "false",
                "status": "PAUSED",
            })
            log_action("create", "campaign", campaign["id"], n["campaign"])
        entry["campaign_id"] = campaign["id"]

        adset = adsets.get(n["adset"])
        if not adset:
            adset = api.request("POST", f"{account}/adsets", {
                "name": n["adset"],
                "campaign_id": campaign["id"],
                "daily_budget": DAILY_BUDGET_CENTS,
                "billing_event": "IMPRESSIONS",
                "optimization_goal": "OFFSITE_CONVERSIONS",
                "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
                "promoted_object": json.dumps({"pixel_id": PIXEL_ID, "custom_event_type": "LEAD"}),
                "attribution_spec": json.dumps(ATTRIBUTION),
                "targeting": json.dumps(TARGETING),
                "status": "PAUSED",
                **DSA,
            })
            log_action("create", "adset", adset["id"], n["adset"])
        entry["adset_id"] = adset["id"]
        STATE.write_text(json.dumps(state, ensure_ascii=False, indent=2))

    if args.execute:
        # Verify: every object exists and is PAUSED.
        for rid, entry in state.items():
            if rid not in ids:
                continue
            c = api.request("GET", entry["campaign_id"], {"fields": "status"})
            a = api.request("GET", entry["adset_id"], {"fields": "status,daily_budget"})
            if c["status"] != "PAUSED" or a["status"] != "PAUSED" or int(a["daily_budget"]) != DAILY_BUDGET_CENTS:
                fail(f"{rid}: not paused or wrong budget: {c} {a}")
        print("verified: all campaigns and ad sets PAUSED at", DAILY_BUDGET_CENTS / 100, "USD/day")


if __name__ == "__main__":
    main()
