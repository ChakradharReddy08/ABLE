"""AgriConnect backend API tests."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    # Fallback to reading from frontend .env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip()
                break
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session", autouse=True)
def seed():
    r = requests.post(f"{API}/seed", timeout=30)
    assert r.status_code == 200


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="session")
def admin():
    return _login("admin@agriconnect.com", "admin123")


@pytest.fixture(scope="session")
def farmer():
    return _login("farmer@agriconnect.com", "farmer123")


@pytest.fixture(scope="session")
def buyer():
    return _login("buyer@agriconnect.com", "buyer123")


def hdr(t):
    return {"Authorization": f"Bearer {t['token']}"}


# ---------- Public ----------
class TestPublic:
    def test_prices_list(self):
        r = requests.get(f"{API}/prices")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 8
        names = {p["vegetable_name"] for p in data}
        assert {"Tomato", "Potato", "Onion"}.issubset(names)
        for p in data:
            assert "kolkata_price" in p and "chennai_price" in p and "delhi_price" in p

    def test_prices_by_city(self):
        r = requests.get(f"{API}/prices/kolkata")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 8
        for p in data:
            assert "price" in p

    def test_collection_points_count(self):
        r = requests.get(f"{API}/collection-points")
        assert r.status_code == 200
        pts = r.json()
        # Expected: 12 (6 destination + 6 origin). Report actual.
        assert len(pts) >= 11, f"Only {len(pts)} points"
        cities = {p["city"] for p in pts}
        for c in ["kolkata", "chennai", "delhi", "nashik", "guntur", "nagpur", "indore", "bhubaneswar"]:
            assert c in cities, f"Missing city {c}"
        # This assertion documents the spec expectation
        assert len(pts) == 12, f"Spec expects 12 collection points, got {len(pts)}"

    def test_collection_points_filter(self):
        r = requests.get(f"{API}/collection-points", params={"city": "nashik"})
        assert r.status_code == 200
        pts = r.json()
        assert len(pts) >= 1
        assert all(p["city"] == "nashik" for p in pts)


# ---------- Auth ----------
class TestAuth:
    def test_register_farmer(self):
        email = f"test_farmer_{uuid.uuid4().hex[:8]}@t.com"
        r = requests.post(f"{API}/auth/register", json={
            "name": "TF", "email": email, "password": "p1", "phone": "1", "role": "farmer", "city": "nashik"
        })
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "farmer"
        # duplicate
        r2 = requests.post(f"{API}/auth/register", json={
            "name": "TF", "email": email, "password": "p1", "phone": "1", "role": "farmer", "city": "nashik"
        })
        assert r2.status_code == 400

    def test_register_buyer(self):
        email = f"test_buyer_{uuid.uuid4().hex[:8]}@t.com"
        r = requests.post(f"{API}/auth/register", json={
            "name": "TB", "email": email, "password": "p1", "phone": "1", "role": "buyer", "city": "chennai"
        })
        assert r.status_code == 200
        assert r.json()["user"]["city"] == "chennai"

    def test_login_and_me(self, farmer):
        r = requests.get(f"{API}/auth/me", headers=hdr(farmer))
        assert r.status_code == 200
        assert r.json()["email"] == "farmer@agriconnect.com"

    def test_invalid_token(self):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": "Bearer bad.token.here"})
        assert r.status_code == 401


# ---------- Calculator ----------
class TestCalculator:
    def test_calc(self):
        r = requests.post(f"{API}/calculator",
                          params={"vegetable_name": "Tomato", "quantity_kg": 100, "destination_city": "kolkata"})
        assert r.status_code == 200
        d = r.json()
        assert d["gross_amount"] == 4000
        assert d["transport_cost"] == 500
        assert d["commission"] == 100
        assert d["net_earnings"] == 3400


# ---------- Sell Requests ----------
class TestSellRequests:
    def test_create_sell_request(self, farmer, buyer, admin):
        r = requests.post(f"{API}/sell-requests",
                          json={"vegetable_name": "Tomato", "quantity_kg": 100, "destination_city": "kolkata"},
                          headers=hdr(farmer))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["rate_per_kg"] == 40
        assert d["total_earnings"] == 3400
        assert d["pickup_station"] == "Nashik Road Station"
        assert d["collection_point"] in ("Howrah Junction", "Sealdah Station")
        pytest.sell_id = d["id"]

        # notifications
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        titles = [x["title"] for x in n]
        assert "Sell Request Created" in titles
        assert "Nearby Railway Station for Drop-off" in titles

        # buyer/admin cannot create sell
        r2 = requests.post(f"{API}/sell-requests",
                           json={"vegetable_name": "Tomato", "quantity_kg": 10, "destination_city": "kolkata"},
                           headers=hdr(buyer))
        assert r2.status_code == 403
        r3 = requests.post(f"{API}/sell-requests",
                           json={"vegetable_name": "Tomato", "quantity_kg": 10, "destination_city": "kolkata"},
                           headers=hdr(admin))
        assert r3.status_code == 403

    def test_get_sell_requests(self, farmer, admin):
        rf = requests.get(f"{API}/sell-requests", headers=hdr(farmer))
        assert rf.status_code == 200
        for req in rf.json():
            assert req["farmer_id"] == farmer["user"]["id"]
        ra = requests.get(f"{API}/sell-requests", headers=hdr(admin))
        assert ra.status_code == 200
        assert len(ra.json()) >= 1


# ---------- Buy Requests ----------
class TestBuyRequests:
    def test_create_buy_request(self, buyer, admin):
        r = requests.post(f"{API}/buy-requests",
                          json={"vegetable_name": "Tomato", "quantity_kg": 50, "preferred_city": "kolkata"},
                          headers=hdr(buyer))
        assert r.status_code == 200
        d = r.json()
        assert d["collection_point"] in ("Howrah Junction", "Sealdah Station")
        pytest.buy_id = d["id"]

        n = requests.get(f"{API}/notifications", headers=hdr(buyer)).json()
        titles = [x["title"] for x in n]
        assert "Buy Request Created" in titles
        assert "Nearby Railway Station for Pickup" in titles

    def test_get_buy_requests(self, buyer, admin):
        rb = requests.get(f"{API}/buy-requests", headers=hdr(buyer))
        assert rb.status_code == 200
        ra = requests.get(f"{API}/buy-requests", headers=hdr(admin))
        assert ra.status_code == 200
        assert len(ra.json()) >= 1


# ---------- Admin Assign / Status / Tracking ----------
class TestAdmin:
    def test_assign_sell_point(self, admin, farmer):
        pts = requests.get(f"{API}/collection-points", params={"city": "kolkata"}).json()
        cp = pts[0]
        r = requests.put(f"{API}/admin/sell-requests/{pytest.sell_id}/assign-point",
                         json={"collection_point_id": cp["id"], "point_role": "delivery"},
                         headers=hdr(admin))
        assert r.status_code == 200

        # bad id
        r2 = requests.put(f"{API}/admin/sell-requests/{pytest.sell_id}/assign-point",
                          json={"collection_point_id": "bad", "point_role": "delivery"},
                          headers=hdr(admin))
        assert r2.status_code == 404

        # non-admin
        r3 = requests.put(f"{API}/admin/sell-requests/{pytest.sell_id}/assign-point",
                          json={"collection_point_id": cp["id"], "point_role": "delivery"},
                          headers=hdr(farmer))
        assert r3.status_code == 403

    def test_assign_sell_pickup(self, admin, farmer):
        pts = requests.get(f"{API}/collection-points", params={"city": "nashik"}).json()
        cp = pts[0]
        r = requests.put(f"{API}/admin/sell-requests/{pytest.sell_id}/assign-point",
                         json={"collection_point_id": cp["id"], "point_role": "pickup"},
                         headers=hdr(admin))
        assert r.status_code == 200
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any(x["title"] == "Drop-off Station Assigned" for x in n)

    def test_assign_buy_point(self, admin, buyer):
        pts = requests.get(f"{API}/collection-points", params={"city": "kolkata"}).json()
        cp = pts[0]
        r = requests.put(f"{API}/admin/buy-requests/{pytest.buy_id}/assign-point",
                         json={"collection_point_id": cp["id"]},
                         headers=hdr(admin))
        assert r.status_code == 200
        b = requests.get(f"{API}/buy-requests/{pytest.buy_id}", headers=hdr(buyer)).json()
        assert b["tracking_status"] == "assigned"
        n = requests.get(f"{API}/notifications", headers=hdr(buyer)).json()
        assert any(x["title"] == "Pickup Station Assigned" for x in n)

    def test_update_status(self, admin):
        r = requests.put(f"{API}/admin/sell-requests/{pytest.sell_id}/status",
                         params={"status": "confirmed"}, headers=hdr(admin))
        assert r.status_code == 200
        r2 = requests.put(f"{API}/admin/buy-requests/{pytest.buy_id}/status",
                          params={"status": "confirmed"}, headers=hdr(admin))
        assert r2.status_code == 200

    def test_tracking_update(self, admin, farmer):
        r = requests.put(f"{API}/tracking/update",
                         json={"request_id": pytest.sell_id, "request_type": "sell", "status": "in_transit"},
                         headers=hdr(admin))
        assert r.status_code == 200
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any(x["title"] == "Tracking Update" for x in n)

    def test_tracking_all(self, admin, farmer):
        r = requests.get(f"{API}/tracking/all", headers=hdr(admin))
        assert r.status_code == 200
        r2 = requests.get(f"{API}/tracking/all", headers=hdr(farmer))
        assert r2.status_code == 403

    def test_stats_users(self, admin):
        r = requests.get(f"{API}/admin/stats", headers=hdr(admin))
        assert r.status_code == 200
        assert "total_farmers" in r.json()
        r2 = requests.get(f"{API}/admin/users", headers=hdr(admin))
        assert r2.status_code == 200
        assert len(r2.json()) >= 3

    def test_update_price_admin_only(self, admin, farmer):
        r = requests.put(f"{API}/prices/Tomato",
                         json={"vegetable_name": "Tomato", "kolkata_price": 40, "chennai_price": 35, "delhi_price": 45},
                         headers=hdr(admin))
        assert r.status_code == 200
        r2 = requests.put(f"{API}/prices/Tomato",
                          json={"vegetable_name": "Tomato", "kolkata_price": 40, "chennai_price": 35, "delhi_price": 45},
                          headers=hdr(farmer))
        assert r2.status_code == 403

    def test_add_collection_point_admin_only(self, admin, farmer):
        cp = {"name": f"TEST_CP_{uuid.uuid4().hex[:6]}", "city": "kolkata", "address": "test", "railway_station": "TS"}
        r = requests.post(f"{API}/collection-points", json=cp, headers=hdr(admin))
        assert r.status_code == 200
        r2 = requests.post(f"{API}/collection-points", json=cp, headers=hdr(farmer))
        assert r2.status_code == 403


# ---------- Notifications ----------
class TestNotifications:
    def test_notifications_flow(self, farmer):
        r = requests.get(f"{API}/notifications", headers=hdr(farmer))
        assert r.status_code == 200
        ns = r.json()
        assert len(ns) > 0
        # sorted desc
        times = [n["created_at"] for n in ns]
        assert times == sorted(times, reverse=True)
        # mark one as read
        r2 = requests.put(f"{API}/notifications/{ns[0]['id']}/read", headers=hdr(farmer))
        assert r2.status_code == 200
        r3 = requests.put(f"{API}/notifications/read-all", headers=hdr(farmer))
        assert r3.status_code == 200
