#!/usr/bin/env python3
"""Drain retryable lead deliveries from the public Sites application."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def main() -> int:
    base = required("LEADS_DELIVERY_URL").rstrip("/")
    key = required("LEADS_DELIVERY_API_KEY")
    request = urllib.request.Request(
        f"{base}/api/internal/deliveries",
        data=json.dumps({"limit": 50}).encode(),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            # Cloudflare may reject urllib's default Python signature (1010).
            "User-Agent": "EuropeAgencyDelivery/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            payload = json.load(response)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")[:500]
        raise RuntimeError(f"Delivery API error {exc.code}: {detail}") from exc
    if not payload.get("ok"):
        raise RuntimeError("Delivery API returned an invalid response")
    print(json.dumps(payload, ensure_ascii=False, sort_keys=True))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001 - service must surface a concise failure
        print(f"delivery_pump_failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
