"""
Pricing & checkout widget tests (Sparkle Cleaners seed).
Covers backend authoritative pricing + Stripe staging redirect for the
two-column public booking widget.
"""
import os
import datetime
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://appointments-staging.preview.emergentagent.com").rstrip("/")
SLUG = "sparkle-cleaners"


@pytest.fixture(scope="module")
def services():
    r = requests.get(f"{BASE_URL}/api/public/services/{SLUG}", timeout=15)
    assert r.status_code == 200, r.text
    body = r.json()
    return body


def _find(services_body, name):
    for s in services_body["data"]:
        if s["name"] == name:
            return s
    raise AssertionError(f"service {name} missing")


def test_seed_services_shape(services):
    """Standard Clean flat $80 + Deep Cleaning hourly $120/hr min 3h + tax 8%."""
    assert services["tax_rate"] == 8.0
    flat = _find(services, "Standard Clean")
    assert flat["pricing_type"] == "flat" and flat["price"] == 80.0
    hourly = _find(services, "Deep Cleaning")
    assert hourly["pricing_type"] == "hourly"
    assert hourly["hourly_rate"] == 120.0
    assert hourly["min_hours"] == 3.0
    assert hourly["quantity_enabled"] is True
    assert hourly["quantity_unit_price"] == 15.0
    names = sorted(a["name"] for a in hourly["addons"])
    assert names == ["Fridge cleaning", "Oven cleaning"]


def test_availability_passes_duration(services):
    """Availability endpoint must accept 'duration' from live selections."""
    hourly = _find(services, "Deep Cleaning")
    # Pick a weekday ~5 days ahead
    d = datetime.date.today() + datetime.timedelta(days=5)
    while d.weekday() >= 5:  # weekday
        d += datetime.timedelta(days=1)
    r = requests.get(
        f"{BASE_URL}/api/public/availability/{SLUG}",
        params={"date": d.isoformat(), "service_id": hourly["id"], "duration": 240},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    slots = r.json()["data"]["slots"]
    assert isinstance(slots, list)
    assert len(slots) > 0, "expected slots for weekday on open business"


def test_stripe_redirect_with_full_pricing(services):
    """POST /public/book/{slug} hourly 3h + 2 rooms + fridge add-on → Stripe url."""
    hourly = _find(services, "Deep Cleaning")
    fridge = next(a for a in hourly["addons"] if a["name"] == "Fridge cleaning")
    # Pick a weekday & a likely-available slot
    d = datetime.date.today() + datetime.timedelta(days=5)
    while d.weekday() >= 5:
        d += datetime.timedelta(days=1)
    av = requests.get(
        f"{BASE_URL}/api/public/availability/{SLUG}",
        params={"date": d.isoformat(), "service_id": hourly["id"], "duration": 240},
        timeout=15,
    ).json()["data"]["slots"]
    assert av, "no slots available"
    t = av[0]["time"]
    payload = {
        "service_id": hourly["id"],
        "staff_id": None,
        "date": d.isoformat(),
        "time": t,
        "hours": 3,
        "quantity": 2,
        "addon_ids": [fridge["id"]],
        "name": "TEST_Pricing Widget",
        "email": "TEST_widget@example.com",
        "phone": "5551234567",
        "notes": "",
        "origin_url": "https://example.com",
    }
    r = requests.post(f"{BASE_URL}/api/public/book/{SLUG}", json=payload, timeout=20)
    assert r.status_code == 200, r.text
    body = r.json()["data"]
    assert body["requires_payment"] is True
    assert body["url"].startswith("https://checkout.stripe.com/") or "stripe" in body["url"]
    assert body["session_id"].startswith("cs_test_") or body["session_id"].startswith("cs_")


def test_flat_service_pricing_shape(services):
    """Flat $80 service has no staff assigned in seed so slots will be empty;
    just confirm the price+duration metadata is correct (frontend renders $80)."""
    flat = _find(services, "Standard Clean")
    assert flat["price"] == 80.0 and flat["duration"] == 60
    assert flat["pricing_type"] == "flat"
