import json
from datetime import datetime, timezone


def _info(days_left, valid=True):
    now = int(datetime.now(timezone.utc).timestamp())
    return {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "is_valid": valid,
        "type": "USER",
        "app_id": "123",
        "user_id": "456",
        "issued_at": now - 100,
        "expires_at": now + int(days_left * 86400),
        "data_access_expires_at": 0,
        "scopes": ["ads_management", "ads_read"],
        "days_left": days_left,
        "warning": days_left <= 7,
    }


def test_alerts_only_when_expiry_band_changes(tmp_path, monkeypatch):
    import meta_token_manager as manager

    monkeypatch.setattr(manager, "STATE_DB", tmp_path / "state.db")
    assert manager.save_check(_info(20)) == ("valid", False)
    assert manager.save_check(_info(6)) == ("expires_7d", True)
    assert manager.save_check(_info(5)) == ("expires_7d", False)
    assert manager.save_check(_info(2)) == ("expires_3d", True)
    assert manager.save_check(_info(0.5)) == ("expires_1d", True)


def test_sqlite_never_contains_access_token(tmp_path, monkeypatch):
    import meta_token_manager as manager

    token = "EAA-super-secret-token-value"
    monkeypatch.setenv("META_ACCESS_TOKEN", token)
    monkeypatch.setattr(manager, "STATE_DB", tmp_path / "state.db")
    manager.save_check(_info(6))

    assert token.encode() not in manager.STATE_DB.read_bytes()


def test_check_notifies_once_for_same_band(tmp_path, monkeypatch):
    import meta_token_manager as manager

    monkeypatch.setattr(manager, "STATE_DB", tmp_path / "state.db")
    monkeypatch.setattr(manager, "inspect_token", lambda: _info(6))
    sent = []
    monkeypatch.setattr(manager, "send_alert", lambda info, status: sent.append((info, status)))

    first = manager.check(notify=True)
    second = manager.check(notify=True)

    assert first["alert_sent"] is True
    assert second["alert_sent"] is False
    assert len(sent) == 1


def test_failed_live_check_is_recorded_and_alerted(tmp_path, monkeypatch):
    import meta_token_manager as manager

    monkeypatch.setattr(manager, "STATE_DB", tmp_path / "state.db")
    monkeypatch.setattr(
        manager,
        "inspect_token",
        lambda: (_ for _ in ()).throw(RuntimeError("expired")),
    )
    sent = []
    monkeypatch.setattr(manager, "send_alert", lambda info, status: sent.append((info, status)))

    result = manager.check(notify=True)

    assert result["is_valid"] is False
    assert result["status"] == "invalid"
    assert result["alert_sent"] is True
    assert sent[0][1] == "invalid"


def test_missing_required_scope_fails_closed(monkeypatch):
    import meta_token_manager as manager

    info = _info(20)
    info["scopes"] = ["ads_read"]
    assert manager._status(info) == ("missing_scopes", "permissions")
