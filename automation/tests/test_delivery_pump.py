import io
import json

import process_deliveries


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *_args):
        self.close()


def test_delivery_pump_uses_cloudflare_safe_user_agent(monkeypatch):
    captured = {}

    def fake_urlopen(request, timeout):
        captured["request"] = request
        captured["timeout"] = timeout
        return FakeResponse(json.dumps({"ok": True}).encode())

    monkeypatch.setenv("LEADS_DELIVERY_URL", "https://models.voltquay.com")
    monkeypatch.setenv("LEADS_DELIVERY_API_KEY", "test-key")
    monkeypatch.setattr(process_deliveries.urllib.request, "urlopen", fake_urlopen)

    assert process_deliveries.main() == 0
    assert captured["timeout"] == 45
    assert captured["request"].full_url.endswith("/api/internal/deliveries")
    assert captured["request"].get_header("User-agent") == "EuropeAgencyDelivery/1.0"
