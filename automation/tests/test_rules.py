import pytest

from meta_ads import Settings, proposals


class FakeClient:
    def __init__(self, currency="USD"):
        self.currency = currency

    def account_info(self):
        return {"currency": self.currency}

    def campaigns(self):
        return [{"id": "101", "name": "EA_LEADS_UA", "effective_status": "ACTIVE"}]

    def insights(self, level):
        if level == "campaign":
            return [{"campaign_name": "EA_LEADS_UA", "spend": "10.10"}]
        assert level == "adset"
        return [{
            "campaign_name": "EA_LEADS_UA",
            "adset_id": "202",
            "adset_name": "EA_UA_BROAD",
            "spend": "8.20",
            "impressions": "1600",
            "ctr": "0.60",
            "frequency": "3.20",
            "actions": [],
        }]


def test_proposes_only_bounded_actions_and_review_flags():
    result = proposals(FakeClient(), Settings(daily_cap_usd=10))
    actions = {(item["action"], item["level"], item["automatic"]) for item in result["decisions"]}
    assert ("pause", "campaign", True) in actions
    assert ("pause", "adset", True) in actions
    assert ("review_creative", "adset", False) in actions
    assert ("review_fatigue", "adset", False) in actions
    assert result["account_spend_today_usd"] == 10.1
    assert result["account_currency"] == "USD"


def test_refuses_budget_rules_when_currency_differs():
    with pytest.raises(RuntimeError, match="currency is EUR"):
        proposals(FakeClient(currency="EUR"), Settings(account_currency="USD"))


class FakePauseClient:
    account = "act_333"

    def __init__(self, campaign):
        self._campaign = campaign
        self.paused = []

    def campaign(self, campaign_id):
        return {"id": campaign_id, **self._campaign}

    def pause(self, campaign_id):
        self.paused.append(campaign_id)
        return {"success": True}

    def adset(self, adset_id):
        return {"id": adset_id, **self._campaign}


def test_pause_campaign_rechecks_account_and_namespace():
    from meta_ads import MetaClient

    client = FakePauseClient({"name": "EA_UA_C01_R05", "account_id": "333"})
    campaign, result = MetaClient.pause_campaign(client, "101")
    assert campaign["name"] == "EA_UA_C01_R05"
    assert result == {"success": True}
    assert client.paused == ["101"]


def test_pause_campaign_refuses_other_account():
    from meta_ads import MetaClient

    client = FakePauseClient({"name": "EA_UA_C01_R05", "account_id": "999"})
    with pytest.raises(RuntimeError, match="another Meta ad account"):
        MetaClient.pause_campaign(client, "101")
    assert client.paused == []


def test_pause_adset_rechecks_parent_campaign_namespace():
    from meta_ads import MetaClient

    client = FakePauseClient({
        "name": "EA_UA_C01_ADSET",
        "account_id": "333",
        "campaign": {"id": "101", "name": "EA_UA_C01_R05"},
    })
    source, result = MetaClient.pause_owned_object(client, "202", "adset")
    assert source["campaign"]["name"] == "EA_UA_C01_R05"
    assert result == {"success": True}
    assert client.paused == ["202"]


def test_pause_adset_refuses_other_namespace():
    from meta_ads import MetaClient

    client = FakePauseClient({
        "name": "OTHER_ADSET",
        "account_id": "333",
        "campaign": {"id": "101", "name": "OTHER_CAMPAIGN"},
    })
    with pytest.raises(RuntimeError, match="outside META_CAMPAIGN_PREFIX"):
        MetaClient.pause_owned_object(client, "202", "adset")
    assert client.paused == []


def test_readiness_verifies_page_from_ad_account_and_pixel(monkeypatch):
    from meta_ads import MetaClient

    monkeypatch.setenv("META_PAGE_ID", "1306928659165439")
    monkeypatch.setenv("META_PIXEL_ID", "3987509884878976")
    client = object.__new__(MetaClient)
    client.account = "act_333990228720844"
    client.account_info = lambda: {
        "id": "act_333990228720844",
        "currency": "USD",
    }
    client.account_pages = lambda: [{"id": "1306928659165439", "name": "TechnoBlog574"}]
    client.account_pixels = lambda: [{"id": "3987509884878976", "name": "Agency"}]
    client.page_identity_preview = lambda page_id: page_id == "1306928659165439"
    client.campaigns = lambda: []

    result = MetaClient.readiness(client)

    assert result["ok"] is True
    assert result["page_available_for_ads"] is True
    assert result["pixel_attached_to_account"] is True
    assert result["mutations_performed"] == 0


def test_readiness_accepts_nonpersistent_page_identity_preview(monkeypatch):
    from meta_ads import MetaClient

    monkeypatch.setenv("META_PAGE_ID", "1306928659165439")
    monkeypatch.setenv("META_PIXEL_ID", "3987509884878976")
    client = object.__new__(MetaClient)
    client.account = "act_333990228720844"
    client.account_info = lambda: {
        "id": "act_333990228720844",
        "currency": "USD",
    }
    client.account_pages = lambda: []
    client.account_pixels = lambda: [{"id": "3987509884878976", "name": "Agency"}]
    client.page_identity_preview = lambda page_id: page_id == "1306928659165439"
    client.campaigns = lambda: []

    result = MetaClient.readiness(client)

    assert result["ok"] is True
    assert result["page_available_for_ads"] is True
    assert result["page_listed_by_promote_pages"] is False
    assert result["page_identity_preview_accepted"] is True
