import asyncio
import logging
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import Response
from pydantic import BaseModel, Field

from deps import db, get_current_user, require_role, notify, audit, now_iso, get_settings
from storage import put_object, get_object, APP_NAME

logger = logging.getLogger(__name__)
router = APIRouter()

ACTIVE_BID = ["SUBMITTED", "OUTBID", "COUNTERED"]
OPEN_REQ = ["OPEN", "BIDDING"]
ALLOWED_IMG = {"image/jpeg", "image/png", "image/webp"}


# ---------- models ----------
class BidCreate(BaseModel):
    request_id: str
    bid_price_per_kg: float = Field(..., gt=0)
    quantity_kg: float = Field(..., gt=0)
    destination: str
    transport_cost_per_kg: float = Field(..., ge=0)
    expected_delivery_date: Optional[str] = None
    message: Optional[str] = None


class BidUpdate(BaseModel):
    bid_price_per_kg: float = Field(..., gt=0)
    quantity_kg: float = Field(..., gt=0)
    destination: Optional[str] = None
    transport_cost_per_kg: float = Field(..., ge=0)
    expected_delivery_date: Optional[str] = None
    message: Optional[str] = None


class CounterCreate(BaseModel):
    price_per_kg: float = Field(..., gt=0)
    message: Optional[str] = None


class CounterRespond(BaseModel):
    action: str = Field(..., pattern="^(accept|reject|new_offer)$")
    price_per_kg: Optional[float] = Field(None, gt=0)
    message: Optional[str] = None


class SettingsUpdate(BaseModel):
    service_fee_per_kg: float = Field(..., ge=0)
    default_transport_per_kg: float = Field(..., ge=0)
    commission_per_kg: float = Field(..., ge=0)


class TransportStatus(BaseModel):
    status: str = Field(..., pattern="^(IN_TRANSIT|DELIVERED)$")
    notes: Optional[str] = None


# ---------- helpers ----------
def parse_dt(s: str) -> datetime:
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def calc(bid_price: float, qty: float, transport: float, fee: float) -> dict:
    net = round(bid_price - transport - fee, 2)
    return {
        "total_bid_value": round(bid_price * qty, 2),
        "net_per_kg": net,
        "net_total": round(net * qty, 2),
    }


def seconds_remaining(req: dict) -> int:
    if not req.get("bidding_ends_at"):
        return 0
    return max(0, int((parse_dt(req["bidding_ends_at"]) - datetime.now(timezone.utc)).total_seconds()))


async def set_request_status(req: dict, new_status: str, user_id: str, action: str, metadata: dict = None):
    await db.sell_requests.update_one({"id": req["id"]}, {"$set": {"request_status": new_status, "updated_at": now_iso()}})
    await audit(req["id"], user_id, action, req.get("request_status"), new_status, metadata)
    req["request_status"] = new_status


async def close_expired_requests():
    now = now_iso()
    cursor = db.sell_requests.find({"request_status": {"$in": OPEN_REQ}, "bidding_ends_at": {"$lte": now}}, {"_id": 0})
    async for req in cursor:
        await set_request_status(req, "BIDDING_CLOSED", "system", "BIDDING_CLOSED")
        count = await db.bids.count_documents({"request_id": req["id"], "status": {"$in": ACTIVE_BID}})
        await notify(req["farmer_id"], "Bidding Closed",
                     f"Bidding for {req['request_code']} ({req['vegetable_name']}) has closed with {count} bid(s). Review and select a bid.", "bidding")


async def notify_closing_soon():
    soon = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    cursor = db.sell_requests.find({"request_status": {"$in": OPEN_REQ}, "bidding_ends_at": {"$lte": soon, "$gt": now_iso()},
                                    "closing_soon_notified": {"$ne": True}}, {"_id": 0})
    async for req in cursor:
        await db.sell_requests.update_one({"id": req["id"]}, {"$set": {"closing_soon_notified": True}})
        await notify(req["farmer_id"], "Bidding Deadline Approaching",
                     f"Bidding for {req['request_code']} ({req['vegetable_name']}) closes within an hour.", "bidding")
        async for b in db.bids.find({"request_id": req["id"], "status": {"$in": ACTIVE_BID}}, {"_id": 0, "trader_id": 1}):
            await notify(b["trader_id"], "Bidding Closing Soon",
                         f"Bidding on {req['request_code']} ({req['vegetable_name']}) closes within an hour. Update your bid if needed.", "bidding")


async def scheduler_loop():
    while True:
        try:
            await close_expired_requests()
            await notify_closing_soon()
        except Exception as e:
            logger.error(f"scheduler error: {e}")
        await asyncio.sleep(30)


async def recompute_outbid(request_id: str):
    bids = await db.bids.find({"request_id": request_id, "status": {"$in": ["SUBMITTED", "OUTBID"]}}, {"_id": 0}).to_list(500)
    if not bids:
        return
    best = max(bids, key=lambda b: (b["net_per_kg"], b["net_total"], -datetime.fromisoformat(b["created_at"]).timestamp()))
    for b in bids:
        new = "SUBMITTED" if b["id"] == best["id"] else "OUTBID"
        if b["status"] != new:
            await db.bids.update_one({"id": b["id"]}, {"$set": {"status": new}})


async def get_request_or_404(request_id: str) -> dict:
    req = await db.sell_requests.find_one({"id": request_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    return req


def bidding_open(req: dict) -> bool:
    return req.get("request_status") in OPEN_REQ and seconds_remaining(req) > 0


def enrich_request(req: dict) -> dict:
    req["seconds_remaining"] = seconds_remaining(req)
    req["bidding_open"] = bidding_open(req)
    return req


# ---------- uploads ----------
@router.post("/uploads/image")
async def upload_image(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if file.content_type not in ALLOWED_IMG:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG or WEBP images allowed")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 5MB")
    ext = file.content_type.split("/")[-1]
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/uploads/{current_user['id']}/{file_id}.{ext}"
    try:
        result = put_object(path, data, file.content_type)
    except Exception as e:
        logger.error(f"upload failed: {e}")
        raise HTTPException(status_code=502, detail="Image storage unavailable, try again")
    await db.files.insert_one({
        "id": file_id, "storage_path": result["path"], "original_filename": file.filename,
        "content_type": file.content_type, "size": result.get("size", len(data)),
        "owner_id": current_user["id"], "is_deleted": False, "created_at": now_iso(),
    })
    return {"id": file_id, "url": f"/api/files/{file_id}"}


@router.get("/files/{file_id}")
async def get_file(file_id: str):
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="File not found")
    data, ct = get_object(rec["storage_path"])
    return Response(content=data, media_type=rec.get("content_type", ct), headers={"Cache-Control": "public, max-age=86400"})


# ---------- settings ----------
@router.get("/settings/pricing")
async def read_settings():
    return await get_settings()


@router.put("/admin/settings/pricing")
async def update_settings(body: SettingsUpdate, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "admin")
    await db.settings.update_one({"key": "pricing"}, {"$set": body.model_dump()}, upsert=True)
    return await get_settings()


# ---------- marketplace ----------
@router.get("/marketplace/requests")
async def marketplace(
    vegetable: Optional[str] = None, location: Optional[str] = None, destination: Optional[str] = None,
    min_qty: Optional[float] = None, max_qty: Optional[float] = None,
    min_price: Optional[float] = None, max_price: Optional[float] = None,
    closing_soon: bool = False, current_user: dict = Depends(get_current_user),
):
    require_role(current_user, "buyer", "admin")
    await close_expired_requests()
    q: dict = {"request_status": {"$in": OPEN_REQ}, "bidding_ends_at": {"$gt": now_iso()}}
    if current_user["role"] == "buyer":
        q["admin_approval"] = "approved"
    if vegetable:
        q["vegetable_name"] = {"$regex": f"^{vegetable}$", "$options": "i"}
    if location:
        q["farmer_location"] = {"$regex": location, "$options": "i"}
    if destination:
        q["destination_city"] = destination.lower()
    if min_qty is not None or max_qty is not None:
        q["quantity_kg"] = {}
        if min_qty is not None:
            q["quantity_kg"]["$gte"] = min_qty
        if max_qty is not None:
            q["quantity_kg"]["$lte"] = max_qty
    if min_price is not None or max_price is not None:
        q["min_price_per_kg"] = {}
        if min_price is not None:
            q["min_price_per_kg"]["$gte"] = min_price
        if max_price is not None:
            q["min_price_per_kg"]["$lte"] = max_price
    if closing_soon:
        q["bidding_ends_at"]["$lte"] = (datetime.now(timezone.utc) + timedelta(hours=6)).isoformat()
    reqs = await db.sell_requests.find(q, {"_id": 0}).sort("bidding_ends_at", 1).to_list(200)
    for r in reqs:
        enrich_request(r)
        r["bid_count"] = await db.bids.count_documents({"request_id": r["id"], "status": {"$in": ACTIVE_BID}})
        mine = await db.bids.find_one({"request_id": r["id"], "trader_id": current_user["id"], "status": {"$in": ACTIVE_BID}}, {"_id": 0})
        r["my_bid"] = mine
    return reqs


# ---------- bids ----------
@router.post("/bids")
async def place_bid(body: BidCreate, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "buyer")
    req = await get_request_or_404(body.request_id)
    if not bidding_open(req):
        raise HTTPException(status_code=400, detail="Bidding is closed for this request")
    if body.quantity_kg > req["quantity_kg"]:
        raise HTTPException(status_code=400, detail=f"Quantity cannot exceed available {req['quantity_kg']} kg")
    existing = await db.bids.find_one({"request_id": req["id"], "trader_id": current_user["id"], "status": {"$in": ACTIVE_BID}}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="You already have an active bid. Update it instead.")
    settings = await get_settings()
    fee = settings["service_fee_per_kg"]
    bid = {
        "id": str(uuid.uuid4()),
        "request_id": req["id"],
        "request_code": req["request_code"],
        "vegetable_name": req["vegetable_name"],
        "farmer_id": req["farmer_id"],
        "farmer_location": req.get("farmer_location"),
        "trader_id": current_user["id"],
        "trader_name": current_user["name"],
        "trader_company": current_user.get("company") or current_user["name"],
        "destination": body.destination,
        "quantity_kg": body.quantity_kg,
        "bid_price_per_kg": body.bid_price_per_kg,
        "transport_cost_per_kg": body.transport_cost_per_kg,
        "service_fee_per_kg": fee,
        **calc(body.bid_price_per_kg, body.quantity_kg, body.transport_cost_per_kg, fee),
        "expected_delivery_date": body.expected_delivery_date,
        "message": body.message,
        "status": "SUBMITTED",
        "history": [{"by": "trader", "price_per_kg": body.bid_price_per_kg, "quantity_kg": body.quantity_kg, "note": body.message, "at": now_iso()}],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.bids.insert_one(bid)
    bid.pop("_id", None)
    if req["request_status"] == "OPEN":
        await set_request_status(req, "BIDDING", current_user["id"], "FIRST_BID_RECEIVED")
    await db.sell_requests.update_one({"id": req["id"]}, {"$inc": {"bid_count": 1}})
    await audit(req["id"], current_user["id"], "BID_PLACED", None, None, {"bid_id": bid["id"], "price": body.bid_price_per_kg, "qty": body.quantity_kg})
    await recompute_outbid(req["id"])
    await notify(req["farmer_id"], "New Bid Received",
                 f"{current_user['name']} bid ₹{body.bid_price_per_kg}/kg for {body.quantity_kg}kg of {req['vegetable_name']} ({req['request_code']}). Net to you: ₹{bid['net_per_kg']}/kg.", "bid")
    return bid


@router.put("/bids/{bid_id}")
async def update_bid(bid_id: str, body: BidUpdate, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "buyer")
    bid = await db.bids.find_one({"id": bid_id, "trader_id": current_user["id"]}, {"_id": 0})
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
    if bid["status"] not in ACTIVE_BID:
        raise HTTPException(status_code=400, detail="Only active bids can be updated")
    req = await get_request_or_404(bid["request_id"])
    if not bidding_open(req):
        raise HTTPException(status_code=400, detail="Bidding is closed for this request")
    if body.quantity_kg > req["quantity_kg"]:
        raise HTTPException(status_code=400, detail=f"Quantity cannot exceed available {req['quantity_kg']} kg")
    fee = bid["service_fee_per_kg"]
    fields = {
        "bid_price_per_kg": body.bid_price_per_kg, "quantity_kg": body.quantity_kg,
        "transport_cost_per_kg": body.transport_cost_per_kg, "destination": body.destination or bid["destination"],
        "expected_delivery_date": body.expected_delivery_date, "message": body.message,
        **calc(body.bid_price_per_kg, body.quantity_kg, body.transport_cost_per_kg, fee),
        "status": "SUBMITTED", "updated_at": now_iso(),
    }
    await db.bids.update_one({"id": bid_id}, {
        "$set": fields,
        "$push": {"history": {"by": "trader", "price_per_kg": body.bid_price_per_kg, "quantity_kg": body.quantity_kg, "note": body.message or "Bid updated", "at": now_iso()}},
    })
    await db.counter_offers.update_many({"bid_id": bid_id, "status": "pending"}, {"$set": {"status": "superseded"}})
    await audit(req["id"], current_user["id"], "BID_UPDATED", None, None, {"bid_id": bid_id, "price": body.bid_price_per_kg, "qty": body.quantity_kg})
    await recompute_outbid(req["id"])
    await notify(req["farmer_id"], "Bid Updated",
                 f"{current_user['name']} updated their bid on {req['request_code']} to ₹{body.bid_price_per_kg}/kg for {body.quantity_kg}kg. Net to you: ₹{fields['net_per_kg']}/kg.", "bid")
    return await db.bids.find_one({"id": bid_id}, {"_id": 0})


@router.get("/bids/my")
async def my_bids(current_user: dict = Depends(get_current_user)):
    require_role(current_user, "buyer")
    bids = await db.bids.find({"trader_id": current_user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for b in bids:
        req = await db.sell_requests.find_one({"id": b["request_id"]}, {"_id": 0})
        b["request"] = enrich_request(req) if req else None
        b["pending_counter"] = await db.counter_offers.find_one({"bid_id": b["id"], "status": "pending", "from_role": "farmer"}, {"_id": 0})
        b["payment"] = await db.payments.find_one({"bid_id": b["id"]}, {"_id": 0})
    return bids


def recommendation(bids: List[dict]) -> dict:
    active = [b for b in bids if b["status"] in ACTIVE_BID]
    if not active:
        return {"bid_count": 0}
    prices = [b["bid_price_per_kg"] for b in active]
    best_net = max(active, key=lambda b: b["net_per_kg"])
    avg = round(sum(prices) / len(prices), 2)
    return {
        "bid_count": len(active),
        "highest_bid": max(prices),
        "average_bid": avg,
        "current_best_bid_id": best_net["id"],
        "best_net_per_kg": best_net["net_per_kg"],
        "recommended_range": [round(min(avg, max(prices)) - 1, 2), max(prices)],
        "label": "System recommendation based on received bids and net farmer return",
    }


@router.get("/bids/request/{request_id}")
async def bids_for_request(request_id: str, current_user: dict = Depends(get_current_user)):
    req = await get_request_or_404(request_id)
    if current_user["role"] == "farmer" and req["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if current_user["role"] == "buyer":
        raise HTTPException(status_code=403, detail="Access denied")
    await close_expired_requests()
    req = enrich_request(await get_request_or_404(request_id))
    bids = await db.bids.find({"request_id": request_id}, {"_id": 0}).sort("net_per_kg", -1).to_list(500)
    for b in bids:
        b["counter_offers"] = await db.counter_offers.find({"bid_id": b["id"]}, {"_id": 0}).sort("created_at", 1).to_list(50)
    payment = await db.payments.find_one({"request_id": request_id}, {"_id": 0})
    transport = await db.transport_details.find_one({"request_id": request_id}, {"_id": 0})
    return {"request": req, "bids": bids, "recommendation": recommendation(bids), "payment": payment, "transport": transport}


@router.post("/bids/{bid_id}/accept")
async def accept_bid(bid_id: str, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "farmer")
    bid = await db.bids.find_one({"id": bid_id}, {"_id": 0})
    if not bid or bid["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=404, detail="Bid not found")
    if bid["status"] not in ACTIVE_BID:
        raise HTTPException(status_code=400, detail="This bid is no longer active")
    req = await get_request_or_404(bid["request_id"])
    if req.get("accepted_bid_id"):
        raise HTTPException(status_code=400, detail="A bid has already been accepted for this request")
    if req["request_status"] not in OPEN_REQ + ["BIDDING_CLOSED"]:
        raise HTTPException(status_code=400, detail="Request is not accepting bid selection")
    await db.bids.update_one({"id": bid_id}, {"$set": {"status": "ACCEPTED", "updated_at": now_iso()}})
    await db.counter_offers.update_many({"bid_id": bid_id, "status": "pending"}, {"$set": {"status": "superseded"}})
    others = await db.bids.find({"request_id": req["id"], "id": {"$ne": bid_id}, "status": {"$in": ACTIVE_BID}}, {"_id": 0}).to_list(500)
    for o in others:
        await db.bids.update_one({"id": o["id"]}, {"$set": {"status": "REJECTED", "updated_at": now_iso()}})
        await notify(o["trader_id"], "Bidding Ended",
                     f"Bidding on {req['request_code']} ({req['vegetable_name']}) has ended. Your bid was not selected.", "bid")
    total_sale = bid["total_bid_value"]
    transport_cost = round(bid["transport_cost_per_kg"] * bid["quantity_kg"], 2)
    service_fee = round(bid["service_fee_per_kg"] * bid["quantity_kg"], 2)
    payment = {
        "id": str(uuid.uuid4()), "request_id": req["id"], "request_code": req["request_code"], "bid_id": bid_id,
        "farmer_id": req["farmer_id"], "trader_id": bid["trader_id"], "trader_name": bid["trader_name"],
        "vegetable_name": req["vegetable_name"], "quantity_kg": bid["quantity_kg"],
        "total_sale_amount": total_sale, "transport_cost": transport_cost, "service_fee": service_fee,
        "final_farmer_amount": bid["net_total"], "status": "PAYMENT_PENDING", "gateway": "simulated",
        "created_at": now_iso(), "updated_at": now_iso(),
    }
    await db.payments.insert_one(payment)
    payment.pop("_id", None)
    await db.transport_details.insert_one({
        "id": str(uuid.uuid4()), "request_id": req["id"], "bid_id": bid_id, "trader_id": bid["trader_id"],
        "pickup_station": req.get("pickup_station"), "pickup_address": req.get("pickup_address"),
        "delivery_point": req.get("collection_point"), "delivery_address": req.get("collection_address"),
        "destination": bid["destination"], "status": "PENDING", "started_at": None, "delivered_at": None, "created_at": now_iso(),
    })
    await db.sell_requests.update_one({"id": req["id"]}, {"$set": {
        "accepted_bid_id": bid_id, "accepted_quantity_kg": bid["quantity_kg"], "accepted_price_per_kg": bid["bid_price_per_kg"],
        "final_farmer_amount": bid["net_total"], "status": "confirmed",
    }})
    await set_request_status(req, "BID_SELECTED", current_user["id"], "BID_ACCEPTED", {"bid_id": bid_id, "trader_id": bid["trader_id"]})
    await audit(req["id"], "system", "PAYMENT_CREATED", None, "PAYMENT_PENDING", {"payment_id": payment["id"]})
    await notify(bid["trader_id"], "Bid Accepted",
                 f"Congratulations! Your bid of ₹{bid['bid_price_per_kg']}/kg for {bid['quantity_kg']}kg {req['vegetable_name']} ({req['request_code']}) was accepted. Please complete payment of ₹{total_sale}.", "bid")
    await notify(current_user["id"], "Bid Accepted",
                 f"You accepted {bid['trader_name']}'s bid on {req['request_code']}. Final amount to you: ₹{bid['net_total']}. Payment is pending from the trader.", "bid")
    return {"message": "Bid accepted", "payment": payment}


@router.post("/bids/{bid_id}/reject")
async def reject_bid(bid_id: str, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "farmer")
    bid = await db.bids.find_one({"id": bid_id}, {"_id": 0})
    if not bid or bid["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=404, detail="Bid not found")
    if bid["status"] not in ACTIVE_BID:
        raise HTTPException(status_code=400, detail="This bid is no longer active")
    await db.bids.update_one({"id": bid_id}, {"$set": {"status": "REJECTED", "updated_at": now_iso()}})
    await db.counter_offers.update_many({"bid_id": bid_id, "status": "pending"}, {"$set": {"status": "superseded"}})
    await audit(bid["request_id"], current_user["id"], "BID_REJECTED", None, None, {"bid_id": bid_id})
    await recompute_outbid(bid["request_id"])
    await notify(bid["trader_id"], "Bid Rejected", f"Your bid on {bid['request_code']} ({bid['vegetable_name']}) was rejected by the farmer.", "bid")
    return {"message": "Bid rejected"}


# ---------- counter offers ----------
@router.post("/bids/{bid_id}/counter")
async def counter_offer(bid_id: str, body: CounterCreate, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "farmer")
    bid = await db.bids.find_one({"id": bid_id}, {"_id": 0})
    if not bid or bid["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=404, detail="Bid not found")
    if bid["status"] not in ACTIVE_BID:
        raise HTTPException(status_code=400, detail="This bid is no longer active")
    req = await get_request_or_404(bid["request_id"])
    if req.get("accepted_bid_id"):
        raise HTTPException(status_code=400, detail="A bid has already been accepted")
    await db.counter_offers.update_many({"bid_id": bid_id, "status": "pending"}, {"$set": {"status": "superseded"}})
    co = {
        "id": str(uuid.uuid4()), "bid_id": bid_id, "request_id": req["id"], "from_role": "farmer", "from_user_id": current_user["id"],
        "to_user_id": bid["trader_id"], "price_per_kg": body.price_per_kg, "previous_price_per_kg": bid["bid_price_per_kg"],
        "message": body.message, "status": "pending", "created_at": now_iso(),
    }
    await db.counter_offers.insert_one(co)
    co.pop("_id", None)
    await db.bids.update_one({"id": bid_id}, {"$set": {"status": "COUNTERED", "updated_at": now_iso()},
                                             "$push": {"history": {"by": "farmer", "price_per_kg": body.price_per_kg, "note": body.message or "Counter offer", "at": now_iso()}}})
    await audit(req["id"], current_user["id"], "COUNTER_OFFER_SENT", None, None, {"bid_id": bid_id, "price": body.price_per_kg})
    await notify(bid["trader_id"], "Counter Offer Received",
                 f"Farmer countered your ₹{bid['bid_price_per_kg']}/kg bid on {req['request_code']} with ₹{body.price_per_kg}/kg.", "counter")
    return co


@router.post("/counter-offers/{counter_id}/respond")
async def respond_counter(counter_id: str, body: CounterRespond, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "buyer")
    co = await db.counter_offers.find_one({"id": counter_id, "status": "pending"}, {"_id": 0})
    if not co or co["to_user_id"] != current_user["id"]:
        raise HTTPException(status_code=404, detail="Counter offer not found or already handled")
    bid = await db.bids.find_one({"id": co["bid_id"]}, {"_id": 0})
    req = await get_request_or_404(co["request_id"])
    if not bidding_open(req) and req["request_status"] != "BIDDING_CLOSED":
        raise HTTPException(status_code=400, detail="Request is no longer negotiable")
    fee = bid["service_fee_per_kg"]
    if body.action == "accept":
        fields = {"bid_price_per_kg": co["price_per_kg"], **calc(co["price_per_kg"], bid["quantity_kg"], bid["transport_cost_per_kg"], fee), "status": "SUBMITTED", "updated_at": now_iso()}
        await db.bids.update_one({"id": bid["id"]}, {"$set": fields, "$push": {"history": {"by": "trader", "price_per_kg": co["price_per_kg"], "note": "Accepted farmer counter offer", "at": now_iso()}}})
        await db.counter_offers.update_one({"id": counter_id}, {"$set": {"status": "accepted", "responded_at": now_iso()}})
        await audit(req["id"], current_user["id"], "COUNTER_OFFER_ACCEPTED", None, None, {"bid_id": bid["id"], "price": co["price_per_kg"]})
        await notify(req["farmer_id"], "Counter Offer Accepted", f"{bid['trader_name']} accepted your counter of ₹{co['price_per_kg']}/kg on {req['request_code']}. You can now accept the bid.", "counter")
    elif body.action == "reject":
        await db.bids.update_one({"id": bid["id"]}, {"$set": {"status": "SUBMITTED", "updated_at": now_iso()}, "$push": {"history": {"by": "trader", "price_per_kg": bid["bid_price_per_kg"], "note": "Rejected farmer counter offer", "at": now_iso()}}})
        await db.counter_offers.update_one({"id": counter_id}, {"$set": {"status": "rejected", "responded_at": now_iso()}})
        await audit(req["id"], current_user["id"], "COUNTER_OFFER_REJECTED", None, None, {"bid_id": bid["id"]})
        await notify(req["farmer_id"], "Counter Offer Rejected", f"{bid['trader_name']} declined your counter of ₹{co['price_per_kg']}/kg on {req['request_code']}. Original bid ₹{bid['bid_price_per_kg']}/kg stands.", "counter")
    else:
        if not body.price_per_kg:
            raise HTTPException(status_code=400, detail="price_per_kg required for a new offer")
        fields = {"bid_price_per_kg": body.price_per_kg, **calc(body.price_per_kg, bid["quantity_kg"], bid["transport_cost_per_kg"], fee), "status": "SUBMITTED", "updated_at": now_iso()}
        await db.bids.update_one({"id": bid["id"]}, {"$set": fields, "$push": {"history": {"by": "trader", "price_per_kg": body.price_per_kg, "note": body.message or "New offer", "at": now_iso()}}})
        await db.counter_offers.update_one({"id": counter_id}, {"$set": {"status": "countered", "responded_at": now_iso()}})
        new_co = {"id": str(uuid.uuid4()), "bid_id": bid["id"], "request_id": req["id"], "from_role": "trader", "from_user_id": current_user["id"],
                  "to_user_id": req["farmer_id"], "price_per_kg": body.price_per_kg, "previous_price_per_kg": co["price_per_kg"],
                  "message": body.message, "status": "accepted", "created_at": now_iso()}
        await db.counter_offers.insert_one(new_co)
        await audit(req["id"], current_user["id"], "NEW_OFFER_SENT", None, None, {"bid_id": bid["id"], "price": body.price_per_kg})
        await notify(req["farmer_id"], "New Offer Received", f"{bid['trader_name']} made a new offer of ₹{body.price_per_kg}/kg on {req['request_code']}.", "counter")
    await recompute_outbid(req["id"])
    return await db.bids.find_one({"id": bid["id"]}, {"_id": 0})


# ---------- payments ----------
@router.get("/payments")
async def list_payments(current_user: dict = Depends(get_current_user)):
    q = {}
    if current_user["role"] == "farmer":
        q = {"farmer_id": current_user["id"]}
    elif current_user["role"] == "buyer":
        q = {"$or": [{"trader_id": current_user["id"]}, {"buyer_id": current_user["id"]}]}
    return await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.post("/payments/{payment_id}/advance")
async def advance_payment(payment_id: str, current_user: dict = Depends(get_current_user)):
    p = await db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Payment not found")
    if current_user["role"] == "buyer" and p["trader_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if current_user["role"] == "farmer":
        raise HTTPException(status_code=403, detail="Only the trader or admin can process payment")
    flow = {"PAYMENT_PENDING": "PAYMENT_PROCESSING", "PAYMENT_PROCESSING": "PAYMENT_COMPLETED"}
    if p["status"] not in flow:
        raise HTTPException(status_code=400, detail="Payment already completed")
    new = flow[p["status"]]
    await db.payments.update_one({"id": payment_id}, {"$set": {"status": new, "updated_at": now_iso(), **({"paid_at": now_iso()} if new == "PAYMENT_COMPLETED" else {})}})
    req = await get_request_or_404(p["request_id"])
    if new == "PAYMENT_PROCESSING":
        await set_request_status(req, "PAYMENT", current_user["id"], "PAYMENT_INITIATED", {"payment_id": payment_id})
    else:
        await set_request_status(req, "TRANSPORT", current_user["id"], "PAYMENT_COMPLETED", {"payment_id": payment_id, "amount": p["total_sale_amount"]})
        await notify(p["farmer_id"], "Payment Completed", f"Payment of ₹{p['total_sale_amount']} for {p['request_code']} is complete. Your final amount ₹{p['final_farmer_amount']} will be settled. Transport is being arranged.", "payment")
        await notify(p["trader_id"], "Payment Completed", f"Your payment of ₹{p['total_sale_amount']} for {p['request_code']} is confirmed. Transport will begin shortly.", "payment")
    return await db.payments.find_one({"id": payment_id}, {"_id": 0})


# ---------- transport ----------
@router.get("/transport")
async def list_transport(current_user: dict = Depends(get_current_user)):
    q = {}
    if current_user["role"] == "buyer":
        q = {"trader_id": current_user["id"]}
    elif current_user["role"] == "farmer":
        ids = [r["id"] async for r in db.sell_requests.find({"farmer_id": current_user["id"]}, {"_id": 0, "id": 1})]
        q = {"request_id": {"$in": ids}}
    return await db.transport_details.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.put("/transport/{request_id}/status")
async def update_transport(request_id: str, body: TransportStatus, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "admin", "buyer")
    t = await db.transport_details.find_one({"request_id": request_id}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Transport record not found")
    if current_user["role"] == "buyer" and t["trader_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    req = await get_request_or_404(request_id)
    if req["request_status"] not in ("TRANSPORT", "DELIVERED") or (body.status == "IN_TRANSIT" and t["status"] != "PENDING") or (body.status == "DELIVERED" and t["status"] == "DELIVERED"):
        raise HTTPException(status_code=400, detail="Invalid transport transition. Payment must be completed first.")
    fields = {"status": body.status, "notes": body.notes}
    if body.status == "IN_TRANSIT":
        fields["started_at"] = now_iso()
        await db.sell_requests.update_one({"id": request_id}, {"$set": {"tracking_status": "in_transit", "status": "in_transit"}})
        await audit(request_id, current_user["id"], "TRANSPORT_STARTED", req["request_status"], "TRANSPORT")
        await notify(req["farmer_id"], "Transport Started", f"Your {req['vegetable_name']} ({req['request_code']}) is in transit to {t.get('destination') or 'destination'}.", "tracking")
        await notify(t["trader_id"], "Transport Started", f"{req['vegetable_name']} ({req['request_code']}) is on its way to {t.get('delivery_point') or t.get('destination')}.", "tracking")
    else:
        fields["delivered_at"] = now_iso()
        await db.sell_requests.update_one({"id": request_id}, {"$set": {"tracking_status": "delivered", "status": "delivered"}})
        await set_request_status(req, "DELIVERED", current_user["id"], "DELIVERY_COMPLETED")
        await db.bids.update_one({"id": t["bid_id"]}, {"$set": {"status": "COMPLETED"}})
        await notify(req["farmer_id"], "Trader Confirmed Delivery", f"Delivery of {req['vegetable_name']} ({req['request_code']}) is confirmed. Please confirm to complete the sale.", "tracking")
        await notify(t["trader_id"], "Delivery Recorded", f"Delivery of {req['request_code']} recorded. Thank you for trading on AgriConnect.", "tracking")
    await db.transport_details.update_one({"request_id": request_id}, {"$set": fields})
    return await db.transport_details.find_one({"request_id": request_id}, {"_id": 0})


@router.post("/sell-requests/{request_id}/complete")
async def complete_request(request_id: str, current_user: dict = Depends(get_current_user)):
    require_role(current_user, "farmer", "admin")
    req = await get_request_or_404(request_id)
    if current_user["role"] == "farmer" and req["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if req["request_status"] != "DELIVERED":
        raise HTTPException(status_code=400, detail="Request must be delivered before completion")
    await set_request_status(req, "COMPLETED", current_user["id"], "REQUEST_COMPLETED")
    t = await db.transport_details.find_one({"request_id": request_id}, {"_id": 0})
    if t:
        await notify(t["trader_id"], "Request Completed", f"{req['request_code']} ({req['vegetable_name']}) is marked completed by the farmer.", "bid")
    return {"message": "Request completed"}


# ---------- audit ----------
@router.get("/audit/request/{request_id}")
async def audit_history(request_id: str, current_user: dict = Depends(get_current_user)):
    req = await get_request_or_404(request_id)
    if current_user["role"] == "farmer" and req["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if current_user["role"] == "buyer":
        has_bid = await db.bids.find_one({"request_id": request_id, "trader_id": current_user["id"]})
        if not has_bid:
            raise HTTPException(status_code=403, detail="Access denied")
    return await db.transactions.find({"request_id": request_id}, {"_id": 0}).sort("timestamp", 1).to_list(500)


# ---------- market indicators ----------
def indicator_label(supply: float, demand: float) -> dict:
    if supply == 0 and demand == 0:
        return {"category": "LOW DEMAND / LOW SUPPLY", "indicator": "Balanced", "icon": "balanced"}
    ratio = demand / supply if supply else float("inf")
    if ratio >= 1.5:
        return {"category": "HIGH DEMAND / LOW SUPPLY", "indicator": "High Demand", "icon": "fire"}
    if ratio >= 1.0:
        return {"category": "HIGH DEMAND / HIGH SUPPLY", "indicator": "Increasing Demand", "icon": "up"}
    if ratio >= 0.5:
        return {"category": "LOW DEMAND / HIGH SUPPLY", "indicator": "Balanced", "icon": "balanced"}
    return {"category": "LOW DEMAND / LOW SUPPLY" if supply < 500 else "LOW DEMAND / HIGH SUPPLY", "indicator": "Low Demand", "icon": "down"}


@router.get("/market/indicators")
async def market_indicators(vegetable: Optional[str] = None, destination: Optional[str] = None):
    q = {"request_status": {"$in": OPEN_REQ + ["BIDDING_CLOSED"]}}
    if vegetable:
        q["vegetable_name"] = vegetable
    reqs = await db.sell_requests.find(q, {"_id": 0}).to_list(1000)
    buy_q = {"status": {"$in": ["pending", "confirmed"]}}
    buy_reqs = await db.buy_requests.find(buy_q, {"_id": 0}).to_list(1000)
    bids = await db.bids.find({"status": {"$in": ACTIVE_BID}}, {"_id": 0}).to_list(2000)
    combos: dict = {}
    for r in reqs:
        key = (r["vegetable_name"], (r.get("destination_city") or "any").lower())
        combos.setdefault(key, {"supply": 0.0, "demand": 0.0})
        combos[key]["supply"] += r["quantity_kg"]
    for b in bids:
        key = (b["vegetable_name"], (b.get("destination") or "any").lower())
        combos.setdefault(key, {"supply": 0.0, "demand": 0.0})
        combos[key]["demand"] += b["quantity_kg"]
    for br in buy_reqs:
        key = (br["vegetable_name"], (br.get("preferred_city") or "any").lower())
        combos.setdefault(key, {"supply": 0.0, "demand": 0.0})
        combos[key]["demand"] += br["quantity_kg"]
    out = []
    for (veg, dest), v in combos.items():
        if destination and dest != destination.lower():
            continue
        out.append({"vegetable_name": veg, "destination": dest, "supply_kg": v["supply"], "demand_kg": v["demand"], **indicator_label(v["supply"], v["demand"])})
    out.sort(key=lambda x: (-x["demand_kg"], x["vegetable_name"]))
    return out


# ---------- dashboards ----------
@router.get("/dashboard/farmer")
async def farmer_dashboard(current_user: dict = Depends(get_current_user)):
    require_role(current_user, "farmer")
    reqs = await db.sell_requests.find({"farmer_id": current_user["id"]}, {"_id": 0}).to_list(1000)
    ids = [r["id"] for r in reqs]
    bids = await db.bids.find({"request_id": {"$in": ids}}, {"_id": 0}).to_list(5000)
    active_bids = [b for b in bids if b["status"] in ACTIVE_BID]
    payments = await db.payments.find({"farmer_id": current_user["id"]}, {"_id": 0}).to_list(1000)
    completed = [r for r in reqs if r.get("request_status") == "COMPLETED"]
    best = max(active_bids, key=lambda b: b["net_per_kg"], default=None)
    return {
        "active_requests": len([r for r in reqs if r.get("request_status") in OPEN_REQ + ["BIDDING_CLOSED"]]),
        "total_bids": len(bids),
        "best_current_bid": {"net_per_kg": best["net_per_kg"], "bid_price_per_kg": best["bid_price_per_kg"], "vegetable_name": best["vegetable_name"], "request_code": best["request_code"]} if best else None,
        "accepted_bids": len([b for b in bids if b["status"] in ("ACCEPTED", "COMPLETED")]),
        "pending_payments": len([p for p in payments if p["status"] != "PAYMENT_COMPLETED"]),
        "completed_sales": len(completed),
        "total_quantity_sold": round(sum(r.get("accepted_quantity_kg", 0) for r in reqs if r.get("request_status") in ("TRANSPORT", "DELIVERED", "COMPLETED")), 2),
        "total_earnings": round(sum(p["final_farmer_amount"] for p in payments if p["status"] == "PAYMENT_COMPLETED"), 2),
    }


@router.get("/dashboard/buyer")
async def buyer_dashboard(current_user: dict = Depends(get_current_user)):
    require_role(current_user, "buyer")
    await close_expired_requests()
    available = await db.sell_requests.count_documents({"request_status": {"$in": OPEN_REQ}, "bidding_ends_at": {"$gt": now_iso()}})
    bids = await db.bids.find({"trader_id": current_user["id"]}, {"_id": 0}).to_list(5000)
    accepted = [b for b in bids if b["status"] in ("ACCEPTED", "COMPLETED")]
    transports = await db.transport_details.find({"trader_id": current_user["id"], "status": {"$ne": "DELIVERED"}}, {"_id": 0}).to_list(1000)
    return {
        "available_requests": available,
        "my_active_bids": len([b for b in bids if b["status"] in ACTIVE_BID]),
        "accepted_bids": len(accepted),
        "rejected_bids": len([b for b in bids if b["status"] == "REJECTED"]),
        "total_purchase_quantity": round(sum(b["quantity_kg"] for b in accepted), 2),
        "total_purchase_value": round(sum(b["total_bid_value"] for b in accepted), 2),
        "pending_deliveries": len(transports),
    }
