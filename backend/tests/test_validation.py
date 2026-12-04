import pytest
from pydantic import ValidationError

from app import LeadInput


def valid_payload():
    return {
        "name": "Test Candidate",
        "age": 24,
        "country": "UA",
        "telegram": "@test_candidate",
        "experience": "none",
        "adult_confirmed": True,
        "privacy_consent": True,
    }


def test_normalizes_telegram_and_country():
    lead = LeadInput(**valid_payload())
    assert lead.telegram == "test_candidate"
    assert lead.country == "UA"


def test_accepts_camel_case_form_fields():
    payload = valid_payload()
    payload["adultConfirmed"] = payload.pop("adult_confirmed")
    payload["privacyConsent"] = payload.pop("privacy_consent")
    lead = LeadInput(**payload)
    assert lead.adult_confirmed is True
    assert lead.privacy_consent is True


@pytest.mark.parametrize("age", [0, 15, 17, 100])
def test_rejects_unsupported_age(age):
    payload = valid_payload()
    payload["age"] = age
    with pytest.raises(ValidationError):
        LeadInput(**payload)


@pytest.mark.parametrize("country", ["RU", "BY", "US", "XX"])
def test_rejects_unsupported_country(country):
    payload = valid_payload()
    payload["country"] = country
    with pytest.raises(ValidationError):
        LeadInput(**payload)


def test_rejects_invalid_telegram():
    payload = valid_payload()
    payload["telegram"] = "bad handle"
    with pytest.raises(ValidationError):
        LeadInput(**payload)
