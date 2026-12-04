from fastapi.testclient import TestClient

from app import app


def payload(**overrides):
    base = {
        "name": "Test Candidate",
        "age": 24,
        "country": "UA",
        "telegram": "@candidate_test",
        "experience": "none",
        "adultConfirmed": True,
        "privacyConsent": True,
        "analyticsConsent": False,
        "utmSource": "integration-test",
    }
    return {**base, **overrides}


def test_health_and_lead_flow():
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["ok"] is True

        created = client.post("/api/leads", json=payload())
        assert created.status_code == 201
        lead_id = created.json()["lead_id"]

        duplicate = client.post("/api/leads", json=payload())
        assert duplicate.status_code == 201
        assert duplicate.json() == {"ok": True, "lead_id": lead_id, "duplicate": True}

        unauthorized = client.get("/api/admin/leads")
        assert unauthorized.status_code == 401

        authorized = client.get(
            "/api/admin/leads",
            headers={"Authorization": "Bearer test-admin-key"},
        )
        assert authorized.status_code == 200
        assert authorized.json()["leads"][0]["utm_source"] == "integration-test"

        updated = client.patch(
            f"/api/admin/leads/{lead_id}",
            json={"status": "contacted"},
            headers={"Authorization": "Bearer test-admin-key"},
        )
        assert updated.status_code == 200
        assert updated.json()["status"] == "contacted"


def test_rejects_policy_and_spam_failures():
    with TestClient(app) as client:
        assert client.post("/api/leads", json=payload(age=17)).status_code == 422
        assert client.post("/api/leads", json=payload(country="RU")).status_code == 422
        assert client.post("/api/leads", json=payload(adultConfirmed=False)).status_code == 422
        assert client.post("/api/leads", json=payload(privacyConsent=False)).status_code == 422
        assert client.post("/api/leads", json=payload(website="spam")).status_code == 422
