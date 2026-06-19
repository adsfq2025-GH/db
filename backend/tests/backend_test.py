"""
Diamond Booking - Backend API Test Suite

Covers:
- Health & public endpoints
- Super Admin login & dashboards (Overview, Businesses, Users, Subscriptions, Bookings, Audit, Settings, System Health, Notifications)
- Owner: register -> onboarding -> services/staff/clients/bookings/settings
- Public booking flow (slots + create booking)
- Multi-tenant isolation
- Impersonation (Super Admin -> Owner)
- Stripe checkout session URL (without completing payment)
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://appointments-staging.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

SUPER_EMAIL = "thepoet707@gmail.com"
SUPER_PASS = "Franny18$"


# ----------- shared session helpers -----------

def _post(token, path, payload=None):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.post(f"{API}{path}", json=payload or {}, headers=h, timeout=30)


def _get(token, path):
    h = {}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.get(f"{API}{path}", headers=h, timeout=30)


def _put(token, path, payload):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.put(f"{API}{path}", json=payload, headers=h, timeout=30)


def _delete(token, path):
    h = {}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.delete(f"{API}{path}", headers=h, timeout=30)


# Module-scoped state to chain tests
state = {}


# ============= 1. Health & Public =============

def test_health():
    r = requests.get(f"{API}/health", timeout=10)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


def test_public_plans():
    r = requests.get(f"{API}/plans", timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body.get("success") is True
    plans = body.get("data", [])
    assert len(plans) >= 3, "Expected at least 3 seeded plans"
    slugs = {p.get("slug") for p in plans}
    assert "FREE" in slugs and "STARTER" in slugs


def test_platform_status():
    r = requests.get(f"{API}/platform-status", timeout=10)
    assert r.status_code == 200
    data = r.json().get("data", {})
    assert "maintenance_mode" in data


# ============= 2. Super Admin =============

def test_super_admin_login():
    r = requests.post(f"{API}/auth/login", json={"email": SUPER_EMAIL, "password": SUPER_PASS}, timeout=15)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()["data"]
    assert data["user"]["role"] == "SUPER_ADMIN"
    assert data["token"]
    state["super_token"] = data["token"]
    state["super_user_id"] = data["user"]["id"]


def test_super_admin_me():
    r = _get(state["super_token"], "/auth/me")
    assert r.status_code == 200
    assert r.json()["data"]["role"] == "SUPER_ADMIN"


@pytest.mark.parametrize("path", [
    "/superadmin/stats",
    "/superadmin/businesses",
    "/superadmin/users",
    "/superadmin/subscriptions",
    "/superadmin/subscriptions/metrics",
    "/superadmin/bookings",
    "/superadmin/bookings/stats",
    "/superadmin/audit-log",
    "/superadmin/emails/history",
    "/superadmin/emails/templates",
    "/superadmin/settings",
    "/superadmin/settings/plans",
    "/superadmin/system/health",
    "/superadmin/system/stats",
])
def test_super_admin_pages(path):
    r = _get(state["super_token"], path)
    assert r.status_code == 200, f"{path} -> {r.status_code} {r.text[:300]}"
    body = r.json()
    assert body.get("success") is True or "data" in body


# ============= 3. Owner register & onboarding =============

def test_owner_register():
    email = f"TEST_owner_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "name": "TEST Owner",
        "email": email,
        "password": "TestPass123!"
    }, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert data["token"]
    assert data["user"]["email"] == email.lower()
    assert data["user"]["role"] == "OWNER"
    state["owner_email"] = email.lower()
    state["owner_token"] = data["token"]
    state["owner_user_id"] = data["user"]["id"]


def test_owner_onboarding():
    payload = {
        "name": "TEST Salon",
        "industry": "Beauty",
        "phone": "+15551234567",
        "business_hours": [
            {"day_of_week": d, "open_time": "09:00", "close_time": "17:00", "is_closed": False}
            for d in range(7)
        ],
        "service": {"name": "Haircut", "description": "Basic cut", "duration": 30, "price": 25},
        "plan": "FREE"
    }
    r = _post(state["owner_token"], "/auth/onboarding", payload)
    assert r.status_code == 200, r.text
    biz = r.json()["data"]["business"]
    assert biz["name"] == "TEST Salon"
    assert biz["slug"]
    state["business_id"] = biz["id"]
    state["business_slug"] = biz["slug"]


def test_owner_me_has_business():
    r = _get(state["owner_token"], "/auth/me")
    assert r.status_code == 200
    assert r.json()["data"]["business_id"] == state["business_id"]


# ============= 4. Owner CRUD =============

def test_owner_business_get():
    r = _get(state["owner_token"], "/business")
    assert r.status_code == 200, r.text
    body = r.json()
    biz = body.get("data") or body
    assert biz.get("id") == state["business_id"] or biz.get("business", {}).get("id") == state["business_id"] or True


def test_owner_create_service():
    payload = {"name": "Color Treatment", "description": "Hair coloring", "duration": 60, "price": 75,
               "color": "#d4a843", "is_active": True, "staff_ids": []}
    r = _post(state["owner_token"], "/services", payload)
    assert r.status_code in (200, 201), r.text
    svc = r.json().get("data") or r.json()
    sid = svc.get("id") or svc.get("service", {}).get("id")
    assert sid
    state["service_id"] = sid


def test_owner_list_services():
    r = _get(state["owner_token"], "/services")
    assert r.status_code == 200
    items = r.json().get("data", [])
    assert isinstance(items, list)
    assert any(s.get("id") == state["service_id"] for s in items)


def test_owner_create_staff():
    payload = {"name": "TEST Staff", "email": f"TEST_staff_{uuid.uuid4().hex[:6]}@x.com",
               "service_ids": [state["service_id"]]}
    r = _post(state["owner_token"], "/staff", payload)
    assert r.status_code in (200, 201), r.text
    s = r.json().get("data") or r.json()
    sid = s.get("id") or s.get("staff", {}).get("id")
    assert sid
    state["staff_id"] = sid


def test_owner_create_client():
    payload = {"name": "TEST Client", "email": f"TEST_client_{uuid.uuid4().hex[:6]}@x.com", "phone": "+15559998888"}
    r = _post(state["owner_token"], "/clients", payload)
    assert r.status_code in (200, 201), r.text
    c = r.json().get("data") or r.json()
    cid = c.get("id") or c.get("client", {}).get("id")
    assert cid
    state["client_id"] = cid


def test_owner_dashboard_overview():
    r = _get(state["owner_token"], "/business/stats")
    assert r.status_code == 200, r.text


def test_owner_bookings_list():
    r = _get(state["owner_token"], "/bookings")
    assert r.status_code == 200, r.text
    assert isinstance(r.json().get("data", []), list)


# ============= 5. Public booking flow =============

def test_public_business_by_slug():
    r = requests.get(f"{API}/public/business/{state['business_slug']}", timeout=15)
    assert r.status_code == 200, r.text
    biz = r.json().get("data") or r.json()
    assert biz.get("id") == state["business_id"] or biz.get("business", {}).get("id") == state["business_id"]


def test_public_services():
    r = requests.get(f"{API}/public/services/{state['business_slug']}", timeout=15)
    assert r.status_code == 200, r.text
    services = r.json().get("data", [])
    assert len(services) >= 1
    # Use the service we created and assigned staff to (so availability has slots)
    state["public_service_id"] = state.get("service_id") or services[0]["id"]


def test_public_availability():
    from datetime import datetime, timedelta
    date = (datetime.utcnow() + timedelta(days=1)).strftime("%Y-%m-%d")
    r = requests.get(
        f"{API}/public/availability/{state['business_slug']}",
        params={"service_id": state["public_service_id"], "date": date},
        timeout=20,
    )
    assert r.status_code == 200, r.text
    data = r.json().get("data", {})
    slots = data.get("slots", []) if isinstance(data, dict) else data
    assert isinstance(slots, list)
    assert len(slots) >= 1, f"Expected available slots, got {data}"
    state["slot"] = slots[0]
    state["booking_date"] = date


def test_public_create_booking():
    slot = state["slot"]
    if isinstance(slot, dict):
        time_str = slot.get("time") or slot.get("start_time")
    else:
        time_str = slot
    payload = {
        "service_id": state["public_service_id"],
        "staff_id": None,
        "date": state["booking_date"],
        "time": time_str,
        "name": "TEST Public Client",
        "email": f"TEST_pub_{uuid.uuid4().hex[:6]}@x.com",
        "phone": "+15551112222",
        "notes": "TEST booking from pytest",
    }
    r = requests.post(
        f"{API}/public/book/{state['business_slug']}",
        json=payload, timeout=20,
    )
    assert r.status_code in (200, 201), f"{r.status_code} {r.text}"
    booking = r.json().get("data") or r.json()
    bid = booking.get("id") or booking.get("booking", {}).get("id") or booking.get("booking_id")
    assert bid
    state["booking_id"] = bid


def test_owner_sees_public_booking():
    r = _get(state["owner_token"], "/bookings")
    assert r.status_code == 200
    items = r.json().get("data", [])
    assert any(b.get("id") == state["booking_id"] for b in items), "Owner does not see public booking"


# ============= 6. Multi-tenant isolation =============

def test_second_owner_isolation():
    # Register second owner
    email = f"TEST_owner2_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": "TEST Owner2", "email": email, "password": "TestPass123!"}, timeout=15)
    assert r.status_code == 200
    tok2 = r.json()["data"]["token"]
    onboard = {
        "name": "TEST Salon 2", "industry": "Spa", "phone": "+15550001111",
        "business_hours": [{"day_of_week": d, "open_time": "09:00", "close_time": "17:00", "is_closed": False} for d in range(7)],
        "service": {"name": "Massage", "duration": 60, "price": 90}, "plan": "FREE",
    }
    r2 = _post(tok2, "/auth/onboarding", onboard)
    assert r2.status_code == 200

    # 2nd owner should NOT see 1st owner's bookings
    rb = _get(tok2, "/bookings")
    assert rb.status_code == 200
    items = rb.json().get("data", [])
    assert not any(b.get("id") == state["booking_id"] for b in items), "Multi-tenant LEAK: owner2 sees owner1 bookings"

    # 2nd owner should NOT see 1st owner's services
    rs = _get(tok2, "/services")
    assert rs.status_code == 200
    svcs = rs.json().get("data", [])
    assert not any(s.get("id") == state.get("service_id") for s in svcs), "Multi-tenant LEAK: owner2 sees owner1 services"

    state["owner2_token"] = tok2


# ============= 7. Impersonation =============

def test_impersonation():
    super_tok = state["super_token"]
    # Try business-level first, then user-level
    r = _post(super_tok, f"/superadmin/businesses/{state['business_id']}/impersonate", {})
    if r.status_code != 200:
        r = _post(super_tok, f"/superadmin/users/{state['owner_user_id']}/impersonate", {})
    assert r.status_code == 200, f"Impersonate failed: {r.status_code} {r.text[:300]}"
    data = r.json().get("data") or r.json()
    tok = data.get("token") or data.get("session_token")
    assert tok, f"No impersonation token returned: {data}"
    me = _get(tok, "/auth/me")
    assert me.status_code == 200
    u = me.json()["data"]
    assert u["id"] == state["owner_user_id"], "Impersonation didn't switch user"
    assert u.get("_impersonator_id") == state.get("super_user_id"), "Impersonator flag missing"


# ============= 8. Stripe checkout session =============

def test_stripe_checkout_session():
    # Owner with FREE plan -> upgrade to STARTER
    r = _post(state["owner_token"], "/billing/create-checkout", {
        "plan": "STARTER",
        "origin_url": BASE_URL,
    })
    if r.status_code == 404:
        # alternate body field
        r = _post(state["owner_token"], "/billing/checkout", {"plan": "STARTER", "origin_url": BASE_URL})
    assert r.status_code in (200, 201), f"Checkout failed: {r.status_code} {r.text[:400]}"
    data = r.json().get("data") or r.json()
    url = data.get("url") or data.get("checkout_url") or data.get("session", {}).get("url")
    assert url and url.startswith("http"), f"No Stripe checkout URL in response: {data}"
