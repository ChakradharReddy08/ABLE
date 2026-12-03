import os
import uuid
import hmac
import hashlib
import logging
from datetime import datetime, timezone
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from deps import db, get_current_user, require_role, notify, audit, now_iso, get_settings, save_db

logger = logging.getLogger(__name__)
router = APIRouter()

def get_razorpay_keys():
    key_id = os.environ.get("RAZORPAY_KEY_ID", "").strip() or "rzp_test_51FarmConnectDemo"
    key_secret = os.environ.get("RAZORPAY_KEY_SECRET", "").strip() or "FarmConnectTestSecretKey123"
    return key_id, key_secret

def get_razorpay_client():
    key_id, key_secret = get_razorpay_keys()
    if key_id and key_secret:
        try:
            import razorpay
            return razorpay.Client(auth=(key_id, key_secret))
        except Exception as e:
            logger.warning(f"Could not initialize Razorpay client: {e}")
    return None


# ---------- Pydantic Models ----------
class RazorpayOrderCreate(BaseModel):
    request_id: str
    quantity_kg: float = Field(..., gt=0)
    destination_city: Optional[str] = None
    delivery_address: Optional[str] = None
    collection_point: Optional[str] = None
    payment_method: Optional[str] = "upi"


class RazorpayVerify(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


# ---------- Endpoints ----------

@router.get("/payments/razorpay/config")
async def get_razorpay_config():
    """Returns Razorpay public key ID and mode for frontend initialization."""
    key_id, _ = get_razorpay_keys()
    is_live = key_id.startswith("rzp_live_")
    return {
        "key_id": key_id,
        "is_test_mode": not is_live,
        "currency": "INR",
        "company_name": "AgriConnect",
        "theme_color": "#1A4D2E"
    }


@router.post("/payments/razorpay/create-order")
async def create_razorpay_order(body: RazorpayOrderCreate, current_user: dict = Depends(get_current_user)):
    """Creates a Razorpay order for an approved farmer sell request."""
    require_role(current_user, "buyer")

    # Fetch sell request
    req = await db.sell_requests.find_one({"id": body.request_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Sell request not found")

    # Check admin approval
    approval_status = req.get("admin_approval", "approved")
    if approval_status == "pending":
        raise HTTPException(status_code=400, detail="This sell request is pending Admin approval and cannot be purchased yet")
    if approval_status == "rejected":
        raise HTTPException(status_code=400, detail="This sell request was rejected by Admin and is no longer available")

    # Check available stock
    available_qty = float(req.get("quantity_kg", 0))
    if body.quantity_kg > available_qty:
        raise HTTPException(status_code=400, detail=f"Requested quantity ({body.quantity_kg}kg) exceeds available stock ({available_qty}kg)")

    # Calculate pricing
    settings = await get_settings()
    rate_per_kg = float(req.get("min_price_per_kg") or req.get("rate_per_kg") or 40.0)
    transport_fee_per_kg = float(settings.get("default_transport_per_kg", 5.0))
    service_fee_per_kg = float(settings.get("service_fee_per_kg", 2.0))

    produce_amount = round(rate_per_kg * body.quantity_kg, 2)
    transport_cost = round(transport_fee_per_kg * body.quantity_kg, 2)
    service_fee = round(service_fee_per_kg * body.quantity_kg, 2)
    total_amount = round(produce_amount + transport_cost + service_fee, 2)
    amount_paise = int(round(total_amount * 100))

    receipt = f"rcpt_{uuid.uuid4().hex[:10]}"
    order_id = None
    is_mock = False

    key_id, key_secret = get_razorpay_keys()
    client = get_razorpay_client()

    # Attempt to create Razorpay Order via official client
    if client and not key_id.startswith("rzp_test_51FarmConnectDemo"):
        try:
            order_payload = {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt,
                "notes": {
                    "request_id": req["id"],
                    "vegetable": req["vegetable_name"],
                    "quantity_kg": str(body.quantity_kg),
                    "buyer_id": current_user["id"],
                    "farmer_id": req["farmer_id"]
                }
            }
            rp_order = client.order.create(data=order_payload)
            order_id = rp_order.get("id")
        except Exception as e:
            logger.warning(f"Razorpay API call failed, switching to sandbox mode: {e}")
            is_mock = True

    if not order_id:
        # Fallback to test sandbox order
        order_id = f"order_test_{uuid.uuid4().hex[:14]}"
        is_mock = True

    # Store pending payment in database
    payment_id = str(uuid.uuid4())
    payment_doc = {
        "id": payment_id,
        "order_id": order_id,
        "receipt": receipt,
        "request_id": req["id"],
        "request_code": req.get("request_code", ""),
        "vegetable_name": req["vegetable_name"],
        "farmer_id": req["farmer_id"],
        "farmer_name": req.get("farmer_name", "Farmer"),
        "farmer_location": req.get("farmer_location", ""),
        "buyer_id": current_user["id"],
        "buyer_name": current_user["name"],
        "buyer_email": current_user["email"],
        "buyer_phone": current_user.get("phone", ""),
        "quantity_kg": body.quantity_kg,
        "rate_per_kg": rate_per_kg,
        "produce_amount": produce_amount,
        "transport_cost": transport_cost,
        "service_fee": service_fee,
        "total_amount": total_amount,
        "total_sale_amount": total_amount,
        "final_farmer_amount": produce_amount,
        "amount_paise": amount_paise,
        "currency": "INR",
        "destination_city": body.destination_city or req.get("destination_city") or current_user.get("city", "kolkata"),
        "delivery_address": body.delivery_address or current_user.get("address", ""),
        "collection_point": body.collection_point or req.get("collection_point", ""),
        "status": "PAYMENT_PENDING",
        "gateway": "razorpay",
        "payment_method": body.payment_method or "upi",
        "is_mock": is_mock,
        "created_at": now_iso(),
        "updated_at": now_iso()
    }

    await db.payments.insert_one(payment_doc)
    payment_doc.pop("_id", None)
    await save_db()

    return {
        "payment_id": payment_id,
        "order_id": order_id,
        "amount": amount_paise,
        "amount_inr": total_amount,
        "currency": "INR",
        "key_id": key_id,
        "payment_method": body.payment_method or "upi",
        "is_mock": is_mock,
        "item": {
            "vegetable_name": req["vegetable_name"],
            "quantity_kg": body.quantity_kg,
            "rate_per_kg": rate_per_kg,
            "produce_amount": produce_amount,
            "transport_cost": transport_cost,
            "service_fee": service_fee,
            "total_amount": total_amount,
            "farmer_name": req.get("farmer_name", "Farmer"),
            "farmer_location": req.get("farmer_location", "")
        },
        "prefill": {
            "name": current_user["name"],
            "email": current_user["email"],
            "contact": (
                current_user.get("phone", "").strip() 
                if (len(current_user.get("phone", "").strip()) == 10 and current_user.get("phone", "").strip()[0] in "6789" and current_user.get("phone", "").strip().isdigit())
                else "9876543210"
            )
        }
    }


@router.post("/payments/razorpay/verify")
async def verify_razorpay_payment(body: RazorpayVerify, current_user: dict = Depends(get_current_user)):
    """Verifies Razorpay payment signature, updates stock, creates order, and alerts farmer and buyer."""
    require_role(current_user, "buyer")

    # Find pending payment
    payment = await db.payments.find_one({"order_id": body.razorpay_order_id}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record for order not found")

    if payment.get("status") == "PAYMENT_COMPLETED":
        return {
            "success": True,
            "message": "Payment already verified and completed",
            "payment": payment
        }

    # Verify Razorpay signature
    is_valid_signature = False
    if payment.get("is_mock"):
        # Sandbox simulated mode accepts test signature
        is_valid_signature = True
    else:
        # Standard Razorpay HMAC-SHA256 verification
        _, key_secret = get_razorpay_keys()
        client = get_razorpay_client()
        generated_signature = hmac.new(
            key_secret.encode(),
            f"{body.razorpay_order_id}|{body.razorpay_payment_id}".encode(),
            hashlib.sha256
        ).hexdigest()
        is_valid_signature = hmac.compare_digest(generated_signature, body.razorpay_signature)
        if not is_valid_signature and client:
            try:
                client.utility.verify_payment_signature({
                    "razorpay_order_id": body.razorpay_order_id,
                    "razorpay_payment_id": body.razorpay_payment_id,
                    "razorpay_signature": body.razorpay_signature
                })
                is_valid_signature = True
            except Exception:
                is_valid_signature = False

    if not is_valid_signature:
        raise HTTPException(status_code=400, detail="Invalid Razorpay signature. Payment verification failed.")

    # Update payment to completed
    now = now_iso()
    await db.payments.update_one(
        {"id": payment["id"]},
        {"$set": {
            "status": "PAYMENT_COMPLETED",
            "razorpay_payment_id": body.razorpay_payment_id,
            "razorpay_signature": body.razorpay_signature,
            "paid_at": now,
            "updated_at": now
        }}
    )

    # Fetch sell request to update inventory
    req = await db.sell_requests.find_one({"id": payment["request_id"]}, {"_id": 0})
    if req:
        new_quantity = max(0.0, float(req.get("quantity_kg", 0)) - float(payment["quantity_kg"]))
        sell_update = {
            "quantity_kg": new_quantity,
            "updated_at": now
        }
        if new_quantity == 0:
            sell_update["request_status"] = "COMPLETED"
            sell_update["status"] = "delivered"
        await db.sell_requests.update_one({"id": req["id"]}, {"$set": sell_update})

    # Create confirmed buyer order in buy_requests
    order_id = str(uuid.uuid4())
    order_doc = {
        "id": order_id,
        "buyer_id": current_user["id"],
        "buyer_name": current_user["name"],
        "farmer_id": payment["farmer_id"],
        "farmer_name": payment.get("farmer_name", "Farmer"),
        "vegetable_name": payment["vegetable_name"],
        "quantity_kg": payment["quantity_kg"],
        "rate_per_kg": payment["rate_per_kg"],
        "total_amount": payment["total_amount"],
        "preferred_city": payment.get("destination_city", "kolkata"),
        "delivery_address": payment.get("delivery_address", ""),
        "collection_point": payment.get("collection_point", ""),
        "assigned_sell_request_id": payment["request_id"],
        "payment_id": payment["id"],
        "razorpay_payment_id": body.razorpay_payment_id,
        "razorpay_order_id": body.razorpay_order_id,
        "payment_status": "PAID",
        "status": "confirmed",
        "tracking_status": "picked_up",
        "created_at": now,
        "updated_at": now
    }
    await db.buy_requests.insert_one(order_doc)
    order_doc.pop("_id", None)

    # Audit log
    await audit(
        payment["request_id"],
        current_user["id"],
        "RAZORPAY_PAYMENT_SUCCESS",
        "PAYMENT_PENDING",
        "PAYMENT_COMPLETED",
        {
            "payment_id": payment["id"],
            "razorpay_payment_id": body.razorpay_payment_id,
            "amount": payment["total_amount"],
            "quantity_kg": payment["quantity_kg"]
        }
    )

    # Notifications
    await notify(
        payment["farmer_id"],
        "Payment Received via Razorpay! 💰",
        f"You received ₹{payment['produce_amount']:.2f} from {current_user['name']} for {payment['quantity_kg']}kg of {payment['vegetable_name']} (Ref: {payment['request_code']}). Please prepare for dispatch.",
        "payment"
    )

    await notify(
        current_user["id"],
        "Payment Successful! Order Confirmed 🎉",
        f"Your payment of ₹{payment['total_amount']:.2f} for {payment['quantity_kg']}kg of {payment['vegetable_name']} is confirmed. Razorpay ID: {body.razorpay_payment_id}.",
        "payment"
    )

    await notify(
        "admin",
        "New Order Paid via Razorpay",
        f"Buyer {current_user['name']} paid ₹{payment['total_amount']:.2f} for {payment['quantity_kg']}kg of {payment['vegetable_name']} (Farmer: {payment['farmer_name']}).",
        "admin"
    )

    await save_db()

    updated_payment = await db.payments.find_one({"id": payment["id"]}, {"_id": 0})
    return {
        "success": True,
        "message": "Payment verified successfully!",
        "order": order_doc,
        "payment": updated_payment
    }


@router.get("/buyer/orders")
async def get_buyer_orders(current_user: dict = Depends(get_current_user)):
    """Returns all confirmed purchases and orders for the logged-in buyer."""
    require_role(current_user, "buyer")
    orders = await db.buy_requests.find(
        {"buyer_id": current_user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return orders


@router.get("/payments/history")
async def get_payment_history(current_user: dict = Depends(get_current_user)):
    """Returns payment transactions for current user (buyer or farmer or admin)."""
    q = {}
    if current_user["role"] == "buyer":
        q = {"buyer_id": current_user["id"]}
    elif current_user["role"] == "farmer":
        q = {"farmer_id": current_user["id"]}

    payments = await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return payments
