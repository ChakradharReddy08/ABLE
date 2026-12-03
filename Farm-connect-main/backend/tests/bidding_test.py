"""AgriConnect bidding/payment/transport/audit e2e API tests."""
import io
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip()
                break
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()


def hdr(t):
    return {"Authorization": f"Bearer {t['token']}"}


@pytest.fixture(scope="module", autouse=True)
def seed():
    r = requests.post(f"{API}/seed", timeout=30)
    assert r.status_code == 200


@pytest.fixture(scope="module")
def admin():
    return _login("admin@agriconnect.com", "admin123")


@pytest.fixture(scope="module")
def farmer():
    return _login("farmer@agriconnect.com", "farmer123")


@pytest.fixture(scope="module")
def buyer_a():
    return _login("buyer@agriconnect.com", "buyer123")


@pytest.fixture(scope="module")
def buyer_b():
    return _login("buyer2@agriconnect.com", "buyer123")


@pytest.fixture(scope="module")
def buyer_c():
    return _login("buyer3@agriconnect.com", "buyer123")


# Shared state for the sequential flow
S = {}


# ---------------- Settings ----------------
class TestSettings:
    def test_public_settings(self):
        r = requests.get(f"{API}/settings/pricing")
        assert r.status_code == 200
        d = r.json()
        assert d["service_fee_per_kg"] == 2
        assert d["default_transport_per_kg"] == 5
        assert d["commission_per_kg"] == 1

    def test_admin_only_update(self, farmer):
        r = requests.put(f"{API}/admin/settings/pricing",
                         json={"service_fee_per_kg": 3, "default_transport_per_kg": 5, "commission_per_kg": 1},
                         headers=hdr(farmer))
        assert r.status_code == 403


# ---------------- Create Sell Request with bidding ----------------
class TestCreateSellRequest:
    def test_create_bidding_request(self, farmer, buyer_a):
        payload = {
            "vegetable_name": "Tomato",
            "quantity_kg": 1000,
            "destination_city": "kolkata",
            "min_price_per_kg": 25,
            "quality_grade": "A",
            "bidding_hours": 48,
            "farmer_location": "Nashik",
            "available_date": "2026-02-01",
            "description": "Fresh farm tomatoes",
        }
        r = requests.post(f"{API}/sell-requests", json=payload, headers=hdr(farmer))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["request_code"].startswith("REQ-")
        assert d["request_status"] == "OPEN"
        assert d["min_price_per_kg"] == 25
        assert d["quality_grade"] == "A"
        assert d.get("bidding_ends_at")
        assert d.get("images") == []
        S["request_id"] = d["id"]
        S["request_code"] = d["request_code"]

        # Buyer notification
        time.sleep(0.5)
        n = requests.get(f"{API}/notifications", headers=hdr(buyer_a)).json()
        assert any("New Matching Request" in x["title"] or "New" in x["title"] for x in n[:10])


# ---------------- Marketplace ----------------
class TestMarketplace:
    def test_farmer_forbidden(self, farmer):
        r = requests.get(f"{API}/marketplace/requests", headers=hdr(farmer))
        assert r.status_code == 403

    def test_buyer_lists(self, buyer_a):
        r = requests.get(f"{API}/marketplace/requests", headers=hdr(buyer_a))
        assert r.status_code == 200
        items = r.json()
        assert any(x["id"] == S["request_id"] for x in items)
        item = next(x for x in items if x["id"] == S["request_id"])
        assert "bid_count" in item
        assert item["seconds_remaining"] > 0
        assert item.get("my_bid") is None

    def test_filters(self, buyer_a):
        r = requests.get(f"{API}/marketplace/requests",
                         params={"vegetable": "Tomato", "destination": "kolkata", "min_qty": 500, "max_qty": 2000, "min_price": 10, "max_price": 100},
                         headers=hdr(buyer_a))
        assert r.status_code == 200
        assert any(x["id"] == S["request_id"] for x in r.json())


# ---------------- Bidding: 3 traders ----------------
class TestBidding:
    def test_bid_validation_qty(self, buyer_a):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 30, "quantity_kg": 1500,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r.status_code == 400

    def test_bid_validation_price(self, buyer_a):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 0, "quantity_kg": 100,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r.status_code == 422

    def test_bid_on_nonexistent(self, buyer_a):
        r = requests.post(f"{API}/bids", json={
            "request_id": "no-such-id", "bid_price_per_kg": 30, "quantity_kg": 100,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r.status_code == 404

    def test_farmer_role_forbidden(self, farmer):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 30, "quantity_kg": 100,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(farmer))
        assert r.status_code == 403

    def test_place_bid_trader_a(self, buyer_a, farmer):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 32, "quantity_kg": 800,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["net_per_kg"] == 27  # 32 - 3 - 2
        assert d["total_bid_value"] == 25600
        assert d["net_total"] == 21600
        assert d["status"] == "SUBMITTED"
        S["bid_a"] = d["id"]

        # request became BIDDING
        req = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        r0 = next(x for x in req if x["id"] == S["request_id"])
        assert r0["request_status"] == "BIDDING"

        # farmer notification
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any("New Bid Received" in x["title"] for x in n[:10])

    def test_duplicate_bid(self, buyer_a):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 33, "quantity_kg": 100,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r.status_code == 400
        assert "active bid" in r.json()["detail"].lower()

    def test_place_bid_trader_b(self, buyer_b):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 35, "quantity_kg": 1000,
            "destination": "kolkata", "transport_cost_per_kg": 8,
        }, headers=hdr(buyer_b))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["net_per_kg"] == 25
        S["bid_b"] = d["id"]

    def test_place_bid_trader_c(self, buyer_c):
        r = requests.post(f"{API}/bids", json={
            "request_id": S["request_id"], "bid_price_per_kg": 31, "quantity_kg": 1000,
            "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_c))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["net_per_kg"] == 26
        S["bid_c"] = d["id"]

    def test_outbid_states(self, farmer):
        r = requests.get(f"{API}/bids/request/{S['request_id']}", headers=hdr(farmer))
        assert r.status_code == 200
        data = r.json()
        bids = {b["id"]: b for b in data["bids"]}
        assert bids[S["bid_a"]]["status"] == "SUBMITTED"
        assert bids[S["bid_b"]]["status"] == "OUTBID"
        assert bids[S["bid_c"]]["status"] == "OUTBID"

    def test_update_bid(self, buyer_c, buyer_a):
        # Update own bid
        r = requests.put(f"{API}/bids/{S['bid_c']}", json={
            "bid_price_per_kg": 30, "quantity_kg": 900, "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_c))
        assert r.status_code == 200, r.text
        # someone else's bid
        r2 = requests.put(f"{API}/bids/{S['bid_c']}", json={
            "bid_price_per_kg": 40, "quantity_kg": 900, "destination": "kolkata", "transport_cost_per_kg": 3,
        }, headers=hdr(buyer_a))
        assert r2.status_code == 404

    def test_recommendation(self, farmer, buyer_a):
        r = requests.get(f"{API}/bids/request/{S['request_id']}", headers=hdr(farmer))
        rec = r.json()["recommendation"]
        assert rec["bid_count"] == 3
        assert rec["highest_bid"] == 35
        assert rec["current_best_bid_id"] == S["bid_a"]
        assert rec["best_net_per_kg"] == 27
        # buyer forbidden
        r2 = requests.get(f"{API}/bids/request/{S['request_id']}", headers=hdr(buyer_a))
        assert r2.status_code == 403


# ---------------- Counter Offer ----------------
class TestCounter:
    def test_counter_and_accept(self, farmer, buyer_a):
        # farmer counters bid A
        r = requests.post(f"{API}/bids/{S['bid_a']}/counter", json={"price_per_kg": 33}, headers=hdr(farmer))
        assert r.status_code == 200, r.text
        counter_id = r.json()["id"]

        # trader sees pending_counter
        my = requests.get(f"{API}/bids/my", headers=hdr(buyer_a)).json()
        mine = next(b for b in my if b["id"] == S["bid_a"])
        assert mine["status"] == "COUNTERED"
        assert mine["pending_counter"] is not None

        # trader notification
        n = requests.get(f"{API}/notifications", headers=hdr(buyer_a)).json()
        assert any("Counter Offer Received" in x["title"] for x in n[:5])

        # trader accepts
        r2 = requests.post(f"{API}/counter-offers/{counter_id}/respond",
                           json={"action": "accept"}, headers=hdr(buyer_a))
        assert r2.status_code == 200, r2.text
        d = r2.json()
        assert d["bid_price_per_kg"] == 33
        assert d["net_per_kg"] == 28
        assert d["status"] == "SUBMITTED"

    def test_counter_reject(self, farmer, buyer_b):
        r = requests.post(f"{API}/bids/{S['bid_b']}/counter", json={"price_per_kg": 36}, headers=hdr(farmer))
        assert r.status_code == 200
        cid = r.json()["id"]
        r2 = requests.post(f"{API}/counter-offers/{cid}/respond", json={"action": "reject"}, headers=hdr(buyer_b))
        assert r2.status_code == 200
        assert r2.json()["bid_price_per_kg"] == 35  # unchanged

    def test_counter_new_offer(self, farmer, buyer_c):
        r = requests.post(f"{API}/bids/{S['bid_c']}/counter", json={"price_per_kg": 33}, headers=hdr(farmer))
        assert r.status_code == 200
        cid = r.json()["id"]
        # new_offer requires price
        r_bad = requests.post(f"{API}/counter-offers/{cid}/respond", json={"action": "new_offer"}, headers=hdr(buyer_c))
        assert r_bad.status_code == 400
        r2 = requests.post(f"{API}/counter-offers/{cid}/respond",
                           json={"action": "new_offer", "price_per_kg": 32}, headers=hdr(buyer_c))
        assert r2.status_code == 200
        assert r2.json()["bid_price_per_kg"] == 32
        # history should be non-empty and growing
        assert len(r2.json()["history"]) >= 2


# ---------------- Accept Bid ----------------
class TestAcceptBid:
    def test_accept_bid_a(self, farmer, buyer_a, buyer_b, buyer_c):
        r = requests.post(f"{API}/bids/{S['bid_a']}/accept", headers=hdr(farmer))
        assert r.status_code == 200, r.text
        d = r.json()
        p = d["payment"]
        assert p["status"] == "PAYMENT_PENDING"
        assert p["total_sale_amount"] == 26400  # 33*800
        assert p["transport_cost"] == 2400
        assert p["service_fee"] == 1600
        assert p["final_farmer_amount"] == 22400
        S["payment_id"] = p["id"]

        # request status
        rr = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        req = next(x for x in rr if x["id"] == S["request_id"])
        assert req["request_status"] == "BID_SELECTED"
        assert req["accepted_bid_id"] == S["bid_a"]

        # bids B and C rejected
        rb = requests.get(f"{API}/bids/request/{S['request_id']}", headers=hdr(farmer)).json()
        bids = {b["id"]: b for b in rb["bids"]}
        assert bids[S["bid_b"]]["status"] == "REJECTED"
        assert bids[S["bid_c"]]["status"] == "REJECTED"

        # trader notified
        n = requests.get(f"{API}/notifications", headers=hdr(buyer_a)).json()
        assert any("Bid Accepted" in x["title"] for x in n[:5])
        nb = requests.get(f"{API}/notifications", headers=hdr(buyer_b)).json()
        assert any("Bidding Ended" in x["title"] for x in nb[:5])

    def test_accept_twice_400(self, farmer):
        r = requests.post(f"{API}/bids/{S['bid_a']}/accept", headers=hdr(farmer))
        assert r.status_code == 400

    def test_accept_rejected_bid_400(self, farmer):
        r = requests.post(f"{API}/bids/{S['bid_b']}/accept", headers=hdr(farmer))
        assert r.status_code == 400


# ---------------- Payment ----------------
class TestPayment:
    def test_list_payments(self, buyer_a, farmer, admin):
        rb = requests.get(f"{API}/payments", headers=hdr(buyer_a)).json()
        assert any(p["id"] == S["payment_id"] for p in rb)
        rf = requests.get(f"{API}/payments", headers=hdr(farmer)).json()
        assert any(p["id"] == S["payment_id"] for p in rf)
        ra = requests.get(f"{API}/payments", headers=hdr(admin)).json()
        assert any(p["id"] == S["payment_id"] for p in ra)

    def test_farmer_advance_forbidden(self, farmer):
        r = requests.post(f"{API}/payments/{S['payment_id']}/advance", headers=hdr(farmer))
        assert r.status_code == 403

    def test_advance_to_processing(self, buyer_a, farmer):
        r = requests.post(f"{API}/payments/{S['payment_id']}/advance", headers=hdr(buyer_a))
        assert r.status_code == 200
        assert r.json()["status"] == "PAYMENT_PROCESSING"
        rr = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        req = next(x for x in rr if x["id"] == S["request_id"])
        assert req["request_status"] == "PAYMENT"

    def test_advance_to_completed(self, buyer_a, farmer):
        r = requests.post(f"{API}/payments/{S['payment_id']}/advance", headers=hdr(buyer_a))
        assert r.status_code == 200
        assert r.json()["status"] == "PAYMENT_COMPLETED"
        rr = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        req = next(x for x in rr if x["id"] == S["request_id"])
        assert req["request_status"] == "TRANSPORT"
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any("Payment Completed" in x["title"] for x in n[:5])

    def test_third_advance_400(self, buyer_a):
        r = requests.post(f"{API}/payments/{S['payment_id']}/advance", headers=hdr(buyer_a))
        assert r.status_code == 400


# ---------------- Transport ----------------
class TestTransport:
    def test_in_transit(self, buyer_a, farmer):
        r = requests.put(f"{API}/transport/{S['request_id']}/status",
                         json={"status": "IN_TRANSIT"}, headers=hdr(buyer_a))
        assert r.status_code == 200, r.text
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any("Transport Started" in x["title"] for x in n[:5])

    def test_delivered(self, buyer_a, farmer):
        r = requests.put(f"{API}/transport/{S['request_id']}/status",
                         json={"status": "DELIVERED"}, headers=hdr(buyer_a))
        assert r.status_code == 200
        rr = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        req = next(x for x in rr if x["id"] == S["request_id"])
        assert req["request_status"] == "DELIVERED"
        n = requests.get(f"{API}/notifications", headers=hdr(farmer)).json()
        assert any("Trader Confirmed Delivery" in x["title"] for x in n[:5])

    def test_complete(self, farmer):
        r = requests.post(f"{API}/sell-requests/{S['request_id']}/complete", headers=hdr(farmer))
        assert r.status_code == 200
        rr = requests.get(f"{API}/sell-requests", headers=hdr(farmer)).json()
        req = next(x for x in rr if x["id"] == S["request_id"])
        assert req["request_status"] == "COMPLETED"


# ---------------- Audit ----------------
class TestAudit:
    def test_audit_ordered(self, farmer):
        r = requests.get(f"{API}/audit/request/{S['request_id']}", headers=hdr(farmer))
        assert r.status_code == 200
        actions = [x["action"] for x in r.json()]
        for expected in ["REQUEST_CREATED", "FIRST_BID_RECEIVED", "BID_PLACED", "COUNTER_OFFER_SENT",
                         "COUNTER_OFFER_ACCEPTED", "BID_ACCEPTED", "PAYMENT_CREATED",
                         "PAYMENT_INITIATED", "PAYMENT_COMPLETED", "TRANSPORT_STARTED",
                         "DELIVERY_COMPLETED", "REQUEST_COMPLETED"]:
            assert expected in actions, f"Missing {expected} in audit trail"
        # ensure timestamps sorted ascending
        ts = [x["timestamp"] for x in r.json()]
        assert ts == sorted(ts)

    def test_audit_forbidden_for_buyer_without_bid(self):
        # register a fresh buyer that has no bid on this request
        email = f"nobid_{uuid.uuid4().hex[:6]}@t.com"
        rr = requests.post(f"{API}/auth/register", json={
            "name": "N", "email": email, "password": "p", "phone": "1", "role": "buyer", "city": "kolkata"
        })
        tok = rr.json()
        r = requests.get(f"{API}/audit/request/{S['request_id']}", headers=hdr(tok))
        assert r.status_code == 403


# ---------------- Market Indicators ----------------
class TestMarketIndicators:
    def test_public(self):
        r = requests.get(f"{API}/market/indicators")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        if data:
            item = data[0]
            for k in ("vegetable_name", "destination", "supply_kg", "demand_kg", "category", "indicator", "icon"):
                assert k in item


# ---------------- Dashboards ----------------
class TestDashboards:
    def test_farmer_dashboard(self, farmer):
        r = requests.get(f"{API}/dashboard/farmer", headers=hdr(farmer))
        assert r.status_code == 200
        d = r.json()
        for k in ("active_requests", "total_bids", "best_current_bid", "accepted_bids",
                  "pending_payments", "completed_sales", "total_quantity_sold", "total_earnings"):
            assert k in d
        assert d["accepted_bids"] >= 1
        assert d["total_earnings"] >= 22400

    def test_buyer_dashboard(self, buyer_a):
        r = requests.get(f"{API}/dashboard/buyer", headers=hdr(buyer_a))
        assert r.status_code == 200
        d = r.json()
        for k in ("available_requests", "my_active_bids", "accepted_bids", "rejected_bids",
                  "total_purchase_quantity", "total_purchase_value", "pending_deliveries"):
            assert k in d


# ---------------- Settings-change affects new bid fee ----------------
class TestFeeChange:
    def test_new_bid_uses_new_fee(self, admin, farmer, buyer_a):
        # Change to 3
        r = requests.put(f"{API}/admin/settings/pricing",
                         json={"service_fee_per_kg": 3, "default_transport_per_kg": 5, "commission_per_kg": 1},
                         headers=hdr(admin))
        assert r.status_code == 200

        # Create fresh sell request
        rc = requests.post(f"{API}/sell-requests", json={
            "vegetable_name": "Tomato", "quantity_kg": 500, "destination_city": "chennai",
            "min_price_per_kg": 20, "bidding_hours": 24,
        }, headers=hdr(farmer))
        assert rc.status_code == 200
        req_id = rc.json()["id"]

        rb = requests.post(f"{API}/bids", json={
            "request_id": req_id, "bid_price_per_kg": 30, "quantity_kg": 200,
            "destination": "chennai", "transport_cost_per_kg": 4,
        }, headers=hdr(buyer_a))
        assert rb.status_code == 200
        assert rb.json()["service_fee_per_kg"] == 3

        # Reset
        r2 = requests.put(f"{API}/admin/settings/pricing",
                          json={"service_fee_per_kg": 2, "default_transport_per_kg": 5, "commission_per_kg": 1},
                          headers=hdr(admin))
        assert r2.status_code == 200


# ---------------- Image Upload ----------------
class TestImages:
    PNG_1x1 = bytes.fromhex(
        "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C489000000"
        "0D49444154789C6300010000000500010D0A2DB40000000049454E44AE426082"
    )

    def test_upload_and_fetch(self, farmer):
        files = {"file": ("t.png", io.BytesIO(self.PNG_1x1), "image/png")}
        r = requests.post(f"{API}/uploads/image", files=files, headers=hdr(farmer))
        assert r.status_code == 200, r.text
        d = r.json()
        assert "id" in d and "url" in d
        fid = d["id"]

        rg = requests.get(f"{API}/files/{fid}")
        assert rg.status_code == 200
        assert rg.headers.get("content-type", "").startswith("image/png")

        # Create sell request with images
        rc = requests.post(f"{API}/sell-requests", json={
            "vegetable_name": "Tomato", "quantity_kg": 200, "destination_city": "kolkata",
            "min_price_per_kg": 20, "bidding_hours": 12, "images": [fid],
        }, headers=hdr(farmer))
        assert rc.status_code == 200
        assert rc.json()["images"] == [fid]

    def test_non_image_rejected(self, farmer):
        files = {"file": ("t.txt", io.BytesIO(b"hello"), "text/plain")}
        r = requests.post(f"{API}/uploads/image", files=files, headers=hdr(farmer))
        assert r.status_code == 400
