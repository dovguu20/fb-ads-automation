from datetime import datetime, timedelta, timezone

import pytest

import stats_bot
from stats_bot import (
    apply_feedback,
    build_report,
    campaign_rows,
    extract_campaign_ratings,
    handle_callback,
    site_leads_by_campaign,
    site_quality_by_campaign,
)


def insight(name="EA_UA_C01_R05", campaign_id="101", spend="6.50", leads=0, ctr="1.20"):
    actions = [{"action_type": "lead", "value": str(leads)}] if leads else []
    return {
        "campaign_id": campaign_id,
        "campaign_name": name,
        "spend": spend,
        "impressions": "1200",
        "clicks": "24",
        "ctr": ctr,
        "actions": actions,
    }


def test_site_leads_are_counted_by_utm_campaign_and_period():
    now = datetime(2026, 9, 9, tzinfo=timezone.utc)
    rows = [
        {"created_at": (now - timedelta(days=1)).isoformat(), "utm_campaign": "EA_UA_C01_R05"},
        {"created_at": (now - timedelta(days=2)).isoformat(), "utm_campaign": "EA_UA_C01_R05"},
        {"created_at": (now - timedelta(days=4)).isoformat(), "utm_campaign": "EA_UA_C01_R05"},
        {"created_at": now.isoformat(), "utm_campaign": "OTHER_CAMPAIGN"},
    ]
    assert site_leads_by_campaign(rows, 3, now) == {"EA_UA_C01_R05": 2}


def test_site_quality_is_grouped_by_campaign_and_qualified_status():
    now = datetime(2026, 9, 9, tzinfo=timezone.utc)
    rows = [
        {"created_at": now.isoformat(), "utm_campaign": "EA_UA_C01_R05", "quality": "good", "status": "qualified"},
        {"created_at": now.isoformat(), "utm_campaign": "EA_UA_C01_R05", "quality": "bad", "status": "rejected"},
        {"created_at": now.isoformat(), "utm_campaign": "EA_UA_C01_R05", "quality": "pending", "status": "converted"},
    ]
    assert site_quality_by_campaign(rows, 3, now) == {
        "EA_UA_C01_R05": {"reviewed": 2, "good": 1, "bad": 1, "qualified": 2},
    }


def test_confirmed_quality_prevents_raw_cpl_from_marking_campaign_bad():
    rows = campaign_rows(
        [insight(spend="20", leads=0)],
        {"EA_UA_C01_R05": 1},
        {"EA_UA_C01_R05": {"reviewed": 1, "good": 1, "bad": 0, "qualified": 1}},
    )
    assert rows[0].flag == "ok"
    assert rows[0].cpql == 20
    report, _ = build_report(rows, 3)
    assert "1 хороших / 1 перевірених" in report
    assert "CPQL 20.00" in report


def test_three_reviewed_without_good_leads_is_marked_bad():
    rows = campaign_rows(
        [insight(spend="3", leads=0)],
        {"EA_UA_C01_R05": 3},
        {"EA_UA_C01_R05": {"reviewed": 3, "good": 0, "bad": 3, "qualified": 0}},
    )
    assert rows[0].flag == "bad"
    assert "0 якісних" in rows[0].reason


def test_zero_site_leads_after_threshold_is_marked_bad_and_gets_pause_review_button():
    rows = campaign_rows([insight()], {})
    assert rows[0].flag == "bad"
    text, keyboard = build_report(rows, 3)
    assert "🔴" in text
    assert "слабкий сирий результат" in text
    assert keyboard[0][0]["callback_data"] == "pause1:101"


def test_campaign_with_site_leads_is_not_marked_bad_even_if_meta_action_is_missing():
    rows = campaign_rows([insight(leads=0)], {"EA_UA_C01_R05": 2})
    assert rows[0].site_leads == 2
    assert rows[0].flag == "ok"
    _, keyboard = build_report(rows, 3)
    assert all(not button[0]["callback_data"].startswith("pause1:") for button in keyboard)


def test_meta_leads_are_used_when_site_admin_source_is_not_configured():
    rows = campaign_rows([insight(leads=2)], None)
    assert rows[0].site_leads == 2
    assert rows[0].flag == "ok"
    text, _ = build_report(rows, 3, lead_source="meta")
    assert "Заявки (Meta): <b>2</b>" in text


def test_batch_feedback_extracts_campaign_quality_and_overrides_raw_label():
    ratings = extract_campaign_ratings("C04 слабкі, C11 — найкращі. Інші поки рано оцінювати.")
    assert ratings == {"C04": "bad", "C11": "good"}
    rows = campaign_rows([
        insight(name="EA_UA_C04_R05", campaign_id="104", spend="2"),
        insight(name="EA_UA_C11_R05", campaign_id="111", spend="6.5"),
    ], {"EA_UA_C04_R05": 1})
    updated = apply_feedback(rows, {"campaign_ratings": ratings})
    by_name = {row.name: row for row in updated}
    assert by_name["EA_UA_C04_R05"].flag == "bad"
    assert "слабка якість" in by_name["EA_UA_C04_R05"].reason
    assert by_name["EA_UA_C11_R05"].flag == "ok"
    assert "хороша якість" in by_name["EA_UA_C11_R05"].reason


class FakeMeta:
    account = "act_333"

    def __init__(self, *, account_id="333", name="EA_UA_C01_R05"):
        self.account_id = account_id
        self.name = name

    def campaign(self, campaign_id):
        return {
            "id": campaign_id,
            "name": self.name,
            "account_id": self.account_id,
            "effective_status": "ACTIVE",
        }

    def pause_campaign(self, campaign_id):
        campaign = self.campaign(campaign_id)
        return campaign, {"success": True}


class FakeTelegram:
    def __init__(self):
        self.answers = []
        self.messages = []

    def answer_callback(self, callback_id, text, alert=False):
        self.answers.append((callback_id, text, alert))

    def send(self, chat_id, text, keyboard=None):
        self.messages.append((chat_id, text, keyboard))


def callback(data, user_id=77, chat_id=88):
    return {
        "callback_query": {
            "id": "cb1",
            "from": {"id": user_id},
            "message": {"chat": {"id": chat_id}},
            "data": data,
        }
    }


def test_first_pause_click_only_creates_confirmation(monkeypatch, tmp_path):
    monkeypatch.setattr(stats_bot, "STATE_PATH", tmp_path / "state.json")
    telegram = FakeTelegram()
    state = {"offset": 0, "pending": {}}
    handle_callback(
        callback("pause1:101"),
        meta=FakeMeta(),
        telegram=telegram,
        allowed_users={77},
        state=state,
    )
    assert len(state["pending"]) == 1
    assert "Підтвердити паузу" in telegram.messages[0][1]
    buttons = telegram.messages[0][2][0]
    assert buttons[0]["callback_data"].startswith("pause2:")
    assert buttons[1]["callback_data"].startswith("cancel:")


def test_second_confirmation_pauses_and_writes_audit(monkeypatch, tmp_path):
    monkeypatch.setattr(stats_bot, "STATE_PATH", tmp_path / "state.json")
    recorded = []
    monkeypatch.setattr(stats_bot, "log_action", recorded.append)
    telegram = FakeTelegram()
    state = {
        "offset": 0,
        "pending": {
            "abc": {"campaign_id": "101", "user_id": 77, "expires_at": 4_000_000_000},
        },
    }
    handle_callback(
        callback("pause2:abc"),
        meta=FakeMeta(),
        telegram=telegram,
        allowed_users={77},
        state=state,
    )
    assert state["pending"] == {}
    assert recorded[0]["mode"] == "telegram_execute"
    assert recorded[0]["action"] == "pause_campaign"
    assert "призупинено" in telegram.messages[0][1]


@pytest.mark.parametrize(
    ("meta", "error"),
    [
        (FakeMeta(account_id="999"), "another ad account"),
        (FakeMeta(name="UNRELATED"), "outside the Europe Agency namespace"),
    ],
)
def test_pause_confirmation_refuses_foreign_or_unrelated_campaign(monkeypatch, tmp_path, meta, error):
    monkeypatch.setattr(stats_bot, "STATE_PATH", tmp_path / "state.json")
    with pytest.raises(RuntimeError, match=error):
        handle_callback(
            callback("pause1:101"),
            meta=meta,
            telegram=FakeTelegram(),
            allowed_users={77},
            state={"offset": 0, "pending": {}},
        )


def test_unauthorized_user_cannot_begin_pause(monkeypatch, tmp_path):
    monkeypatch.setattr(stats_bot, "STATE_PATH", tmp_path / "state.json")
    telegram = FakeTelegram()
    state = {"offset": 0, "pending": {}}
    handle_callback(
        callback("pause1:101", user_id=999),
        meta=FakeMeta(),
        telegram=telegram,
        allowed_users={77},
        state=state,
    )
    assert state["pending"] == {}
    assert telegram.answers == [("cb1", "Немає доступу", True)]
