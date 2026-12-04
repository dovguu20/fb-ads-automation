#!/usr/bin/env python3
"""Small, auditable Meta Ads operator. Read-only unless --execute is passed."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from meta_token_manager import get_token


ROOT = Path(__file__).resolve().parent
LOG_PATH = Path(os.environ.get("META_ACTION_LOG", ROOT / "data" / "actions.jsonl"))
CAMPAIGN_PREFIX = os.environ.get("META_CAMPAIGN_PREFIX", "EA_")


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def money(value: Any) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def action_count(row: dict[str, Any], names: set[str]) -> int:
    total = 0.0
    for action in row.get("actions", []) or []:
        if action.get("action_type") in names:
            total += money(action.get("value"))
    return int(total)


@dataclass
class Settings:
    daily_cap_usd: float = float(os.environ.get("META_DAILY_CAP_USD", "45"))
    account_currency: str = os.environ.get("META_ACCOUNT_CURRENCY", "USD").upper()
    zero_lead_pause_usd: float = float(os.environ.get("META_ZERO_LEAD_PAUSE_USD", "8"))
    low_ctr_threshold: float = float(os.environ.get("META_LOW_CTR_THRESHOLD", "0.7"))
    low_ctr_min_impressions: int = int(os.environ.get("META_LOW_CTR_MIN_IMPRESSIONS", "1500"))
    frequency_warning: float = float(os.environ.get("META_FREQUENCY_WARNING", "3"))


class MetaClient:
    def __init__(self) -> None:
        self.token = get_token()
        version = required("META_API_VERSION")
        if not version.startswith("v") or "." not in version:
            raise RuntimeError("META_API_VERSION must look like vXX.X")
        self.base = f"https://graph.facebook.com/{version}"
        account = required("META_AD_ACCOUNT_ID").removeprefix("act_")
        if not account.isdigit():
            raise RuntimeError("META_AD_ACCOUNT_ID must contain digits only")
        self.account = f"act_{account}"

    def request(self, method: str, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        payload = {**(params or {}), "access_token": self.token}
        url = f"{self.base}/{path.lstrip('/')}"
        body = None
        if method == "GET":
            url += "?" + urllib.parse.urlencode(payload)
        else:
            body = urllib.parse.urlencode(payload).encode()
        request = urllib.request.Request(url, data=body, method=method)
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")[:1000]
            raise RuntimeError(f"Meta API error {exc.code}: {detail}") from exc

    def campaigns(self) -> list[dict[str, Any]]:
        result = self.request("GET", f"{self.account}/campaigns", {
            "fields": "id,name,status,effective_status,daily_budget,lifetime_budget",
            "limit": 200,
        })
        return [item for item in result.get("data", []) if item.get("name", "").startswith(CAMPAIGN_PREFIX)]

    def campaign(self, campaign_id: str) -> dict[str, Any]:
        if not campaign_id.isdigit():
            raise RuntimeError("Refusing non-numeric Meta campaign id")
        return self.request("GET", campaign_id, {
            "fields": "id,name,account_id,status,effective_status",
        })

    def adset(self, adset_id: str) -> dict[str, Any]:
        if not adset_id.isdigit():
            raise RuntimeError("Refusing non-numeric Meta ad set id")
        return self.request("GET", adset_id, {
            "fields": "id,name,account_id,status,effective_status,campaign{id,name}",
        })

    def account_info(self) -> dict[str, Any]:
        return self.request("GET", self.account, {
            "fields": "id,name,currency,timezone_name,account_status,disable_reason",
        })

    def account_pages(self) -> list[dict[str, Any]]:
        result = self.request("GET", f"{self.account}/promote_pages", {
            "fields": "id,name,category",
            "limit": 100,
        })
        return result.get("data", [])

    def account_pixels(self) -> list[dict[str, Any]]:
        result = self.request("GET", f"{self.account}/adspixels", {
            "fields": "id,name,last_fired_time",
            "limit": 100,
        })
        return result.get("data", [])

    def page_identity_preview(self, page_id: str) -> bool:
        """Verify that Meta accepts the Page as an ad identity without creating an ad."""
        if not page_id.isdigit():
            raise RuntimeError("META_PAGE_ID must contain digits only")
        site_url = os.environ.get("META_SITE_URL", "https://models.voltquay.com/")
        creative = {
            "object_story_spec": {
                "page_id": page_id,
                "link_data": {
                    "link": site_url,
                    "message": "Europe Agency API readiness check",
                    "name": "Europe Agency",
                },
            },
        }
        result = self.request("GET", f"{self.account}/generatepreviews", {
            "ad_format": "MOBILE_FEED_STANDARD",
            "creative": json.dumps(creative, ensure_ascii=False),
        })
        return bool(result.get("data"))

    def capi_test(self) -> dict[str, Any]:
        pixel_id = required("META_PIXEL_ID")
        test_event_code = required("META_TEST_EVENT_CODE")
        if not pixel_id.isdigit():
            raise RuntimeError("META_PIXEL_ID must contain digits only")
        event_id = f"ea-preflight-{uuid.uuid4()}"
        external_id = hashlib.sha256(event_id.encode()).hexdigest()
        response = self.request("POST", f"{pixel_id}/events", {
            "data": json.dumps([{
                "event_name": "Lead",
                "event_time": int(datetime.now(timezone.utc).timestamp()),
                "event_id": event_id,
                "event_source_url": os.environ.get("META_SITE_URL", "https://models.voltquay.com/"),
                "action_source": "website",
                "user_data": {
                    "external_id": [external_id],
                    "client_user_agent": "EuropeAgency-CAPI-Preflight/1.0",
                },
            }]),
            "test_event_code": test_event_code,
        })
        return {"event_id": event_id, "response": response}

    def readiness(self) -> dict[str, Any]:
        expected_pixel = required("META_PIXEL_ID")
        expected_page = required("META_PAGE_ID")
        account = self.account_info()
        pages = self.account_pages()
        pixels = self.account_pixels()
        page_ids = {str(item.get("id")) for item in pages}
        pixel_ids = {str(item.get("id")) for item in pixels}
        page_listed = expected_page in page_ids
        page_preview_accepted = self.page_identity_preview(expected_page)
        page_available = page_listed or page_preview_accepted
        return {
            "ok": (
                str(account.get("id")) == self.account
                and page_available
                and expected_pixel in pixel_ids
                and str(account.get("currency", "")).upper() == "USD"
            ),
            "account": account,
            "expected_page_id": expected_page,
            "page_available_for_ads": page_available,
            "page_listed_by_promote_pages": page_listed,
            "page_identity_preview_accepted": page_preview_accepted,
            "pages": pages,
            "expected_pixel_id": expected_pixel,
            "pixel_attached_to_account": expected_pixel in pixel_ids,
            "pixels": pixels,
            "namespaced_campaign_count": len(self.campaigns()),
            "mutations_performed": 0,
        }

    def insights(self, level: str, date_preset: str = "today") -> list[dict[str, Any]]:
        result = self.request("GET", f"{self.account}/insights", {
            "level": level,
            "date_preset": date_preset,
            "fields": "account_id,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,reach,clicks,ctr,cpc,cpm,frequency,actions",
            "limit": 500,
        })
        return [row for row in result.get("data", []) if row.get("campaign_name", "").startswith(CAMPAIGN_PREFIX)]

    def pause(self, object_id: str) -> dict[str, Any]:
        if not object_id.isdigit():
            raise RuntimeError("Refusing non-numeric Meta object id")
        return self.request("POST", object_id, {"status": "PAUSED"})

    def pause_campaign(self, campaign_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
        """Pause only an owned, namespaced campaign after re-reading it from Meta."""
        campaign = self.campaign(campaign_id)
        account_id = str(campaign.get("account_id", "")).removeprefix("act_")
        expected_account = self.account.removeprefix("act_")
        if account_id != expected_account:
            raise RuntimeError("Refusing campaign from another Meta ad account")
        if not str(campaign.get("name", "")).startswith(CAMPAIGN_PREFIX):
            raise RuntimeError("Refusing campaign outside META_CAMPAIGN_PREFIX")
        result = self.pause(campaign_id)
        return campaign, result

    def pause_owned_object(self, object_id: str, level: str) -> tuple[dict[str, Any], dict[str, Any]]:
        """Pause only a re-read object owned by this account and EA_ campaign."""
        if level == "campaign":
            return self.pause_campaign(object_id)
        if level != "adset":
            raise RuntimeError(f"Refusing unsupported automatic pause level: {level}")
        adset = self.adset(object_id)
        account_id = str(adset.get("account_id", "")).removeprefix("act_")
        expected_account = self.account.removeprefix("act_")
        campaign = adset.get("campaign") or {}
        if account_id != expected_account:
            raise RuntimeError("Refusing ad set from another Meta ad account")
        if not str(campaign.get("name", "")).startswith(CAMPAIGN_PREFIX):
            raise RuntimeError("Refusing ad set outside META_CAMPAIGN_PREFIX")
        result = self.pause(object_id)
        return adset, result


def log_action(action: dict[str, Any]) -> None:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    record = {"at": datetime.now(timezone.utc).isoformat(), **action}
    with LOG_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False) + "\n")


def proposals(client: MetaClient, settings: Settings) -> dict[str, Any]:
    campaigns = client.campaigns()
    account_info = client.account_info()
    account_currency = str(account_info.get("currency", "")).upper()
    if account_currency != settings.account_currency:
        raise RuntimeError(
            f"Ad account currency is {account_currency or 'unknown'}, expected {settings.account_currency}; refusing budget rules"
        )
    campaign_rows = client.insights("campaign")
    adsets = client.insights("adset")
    account_spend = sum(money(row.get("spend")) for row in campaign_rows)
    decisions: list[dict[str, Any]] = []

    if account_spend >= settings.daily_cap_usd:
        for campaign in campaigns:
            if campaign.get("effective_status") == "ACTIVE":
                decisions.append({
                    "action": "pause",
                    "level": "campaign",
                    "id": campaign["id"],
                    "name": campaign["name"],
                    "reason": f"daily portfolio spend ${account_spend:.2f} reached ${settings.daily_cap_usd:.2f} cap",
                    "automatic": True,
                })

    lead_actions = {"lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"}
    for row in adsets:
        spend = money(row.get("spend"))
        impressions = int(money(row.get("impressions")))
        ctr = money(row.get("ctr"))
        frequency = money(row.get("frequency"))
        leads = action_count(row, lead_actions)

        if spend >= settings.zero_lead_pause_usd and leads == 0:
            decisions.append({
                "action": "pause", "level": "adset", "id": row.get("adset_id"),
                "name": row.get("adset_name"), "reason": f"spent ${spend:.2f} with 0 leads",
                "automatic": True,
            })
        if impressions >= settings.low_ctr_min_impressions and ctr < settings.low_ctr_threshold:
            decisions.append({
                "action": "review_creative", "level": "adset", "id": row.get("adset_id"),
                "name": row.get("adset_name"), "reason": f"CTR {ctr:.2f}% after {impressions} impressions",
                "automatic": False,
            })
        if frequency >= settings.frequency_warning:
            decisions.append({
                "action": "review_fatigue", "level": "adset", "id": row.get("adset_id"),
                "name": row.get("adset_name"), "reason": f"frequency {frequency:.2f}",
                "automatic": False,
            })

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "campaign_prefix": CAMPAIGN_PREFIX,
        "account_currency": account_currency,
        "account_spend_today_usd": round(account_spend, 2),
        "daily_cap_usd": settings.daily_cap_usd,
        "decisions": decisions,
        "adsets": adsets,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["health", "readiness", "capi-test", "snapshot", "review", "apply-rules"])
    parser.add_argument("--execute", action="store_true", help="Perform automatic pause actions. Without this flag everything is read-only.")
    args = parser.parse_args()

    client = MetaClient()
    if args.command == "health":
        print(json.dumps({"ok": True, "campaigns": len(client.campaigns())}))
        return 0
    if args.command == "readiness":
        result = client.readiness()
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return 0 if result["ok"] else 2
    if args.command == "capi-test":
        print(json.dumps(client.capi_test(), indent=2, ensure_ascii=False))
        return 0
    if args.command == "snapshot":
        print(json.dumps({"campaigns": client.campaigns(), "campaign_insights": client.insights("campaign"), "adset_insights": client.insights("adset")}, indent=2))
        return 0

    review = proposals(client, Settings())
    if args.command == "apply-rules" and args.execute:
        for decision in review["decisions"]:
            if decision["automatic"] and decision["action"] == "pause" and decision.get("id"):
                source, result = client.pause_owned_object(str(decision["id"]), str(decision["level"]))
                log_action({"mode": "execute", "decision": decision, "source": source, "result": result})
                decision["executed"] = True
    else:
        for decision in review["decisions"]:
            log_action({"mode": "proposal", "decision": decision})

    print(json.dumps(review, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(json.dumps({"ok": False, "error": str(error)}), file=sys.stderr)
        raise SystemExit(2)
