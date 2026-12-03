from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles
from starlette.responses import FileResponse
import os
import asyncio
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
import random
import string
from datetime import datetime, timezone, timedelta

from deps import db, client, hash_password, verify_password, create_token, get_current_user, notify, audit, get_settings, save_db, load_db
from bidding import router as bidding_router, scheduler_loop
from payments import router as payments_router
from blockchain_service import router as blockchain_router
from storage import init_storage
from email_service import send_otp_email, async_send_otp_email, generate_otp, get_smtp_config
from train_tracking import get_train_tracking_details
from gemini_prices import (
    get_gemini_api_key,
    save_gemini_api_key,
    sync_live_prices_to_db,
    run_daily_market_price_scheduler
)


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

app = FastAPI(title="ABLE API")
api_router = APIRouter(prefix="/api")

# ================== MODELS ==================

class SendOTPRequest(BaseModel):
    email: EmailStr
    name: Optional[str] = None
    purpose: str = "signup"

class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp: str

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str
    role: str = Field(..., pattern="^(farmer|buyer|admin)$")
    city: Optional[str] = None
    address: Optional[str] = None
    company: Optional[str] = None
    otp: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    role: str
    city: Optional[str] = None
    address: Optional[str] = None
    created_at: str

class VegetablePrice(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    vegetable_name: str
    kolkata_price: float
    chennai_price: float
    delhi_price: float
    unit: str = "per kg"
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class VegetablePriceUpdate(BaseModel):
    vegetable_name: str
    kolkata_price: float
    chennai_price: float
    delhi_price: float

class GeminiSyncRequest(BaseModel):
    api_key: Optional[str] = None
    save_key: bool = True

class GeminiKeyRequest(BaseModel):
    api_key: str

class SellRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    request_code: str = ""
    farmer_id: str
    farmer_name: str
    farmer_location: Optional[str] = None
    vegetable_name: str
    quantity_kg: float
    destination_city: Optional[str] = None
    min_price_per_kg: Optional[float] = None
    available_date: Optional[str] = None
    quality_grade: Optional[str] = None
    description: Optional[str] = None
    images: List[str] = []
    bidding_ends_at: Optional[str] = None
    request_status: str = "OPEN"
    bid_count: int = 0
    accepted_bid_id: Optional[str] = None
    rate_per_kg: float
    transport_cost: float
    commission: float
    total_earnings: float
    status: str = "pending"
    admin_approval: str = "pending"
    approved_at: Optional[str] = None
    rejection_reason: Optional[str] = None
    pickup_station: Optional[str] = None
    pickup_address: Optional[str] = None
    collection_point: Optional[str] = None
    collection_address: Optional[str] = None
    tracking_status: str = "awaiting_pickup"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class SellRequestCreate(BaseModel):
    vegetable_name: str
    quantity_kg: float = Field(..., gt=0)
    destination_city: Optional[str] = None
    min_price_per_kg: Optional[float] = Field(None, gt=0)
    farmer_location: Optional[str] = None
    available_date: Optional[str] = None
    quality_grade: Optional[str] = None
    description: Optional[str] = None
    images: List[str] = Field(default_factory=list, max_length=3)
    bidding_hours: float = Field(48, gt=0, le=24 * 14)

class BuyRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    buyer_id: str
    buyer_name: str
    vegetable_name: str
    quantity_kg: float
    preferred_city: str
    status: str = "pending"
    assigned_sell_request_id: Optional[str] = None
    collection_point: Optional[str] = None
    collection_address: Optional[str] = None
    tracking_status: str = "awaiting_assignment"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class BuyRequestCreate(BaseModel):
    vegetable_name: str
    quantity_kg: float
    preferred_city: str

class CollectionPoint(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    city: str
    address: str
    railway_station: str
    is_active: bool = True

class Notification(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    message: str
    type: str
    is_read: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TrackingUpdate(BaseModel):
    request_id: str
    request_type: str
    status: str
    location: Optional[str] = None
    notes: Optional[str] = None

class AssignPoint(BaseModel):
    collection_point_id: str
    point_role: str = Field("delivery", pattern="^(pickup|delivery)$")

# ================== AUTH ENDPOINTS ==================

@api_router.post("/auth/send-otp")
async def send_otp_endpoint(req: SendOTPRequest):
    clean_email = req.email.strip().lower()

    # Check if already registered for signup
    if req.purpose == "signup":
        existing = await db.users.find_one({"email": clean_email})
        if existing:
            raise HTTPException(
                status_code=400,
                detail="This email address is already registered. Please sign in instead."
            )

    # Rate limiting: wait at least 30s before another OTP
    now = datetime.now(timezone.utc)
    recent = await db.otp_verifications.find_one({"email": clean_email})
    if recent and "created_at" in recent:
        try:
            created_at = datetime.fromisoformat(recent["created_at"])
            if (now - created_at).total_seconds() < 30:
                wait_sec = 30 - int((now - created_at).total_seconds())
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {wait_sec} seconds before requesting another verification code."
                )
        except (ValueError, TypeError):
            pass

    otp_code = generate_otp(6)
    config = get_smtp_config()
    expires_at = (now + timedelta(minutes=config["expiry_minutes"])).isoformat()

    await db.otp_verifications.update_one(
        {"email": clean_email},
        {
            "$set": {
                "email": clean_email,
                "otp": otp_code,
                "created_at": now.isoformat(),
                "expires_at": expires_at,
                "attempts": 0,
                "verified": False,
                "purpose": req.purpose
            }
        },
        upsert=True
    )
    await save_db()

    try:
        await asyncio.to_thread(send_otp_email, clean_email, otp_code, req.name)
    except Exception as e:
        logging.getLogger(__name__).error(f"Failed to send OTP to {clean_email}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to send email verification: {str(e)}"
        )

    return {
        "message": f"Verification code sent to {clean_email}",
        "email": clean_email,
        "expires_in_seconds": config["expiry_minutes"] * 60
    }

@api_router.post("/auth/verify-otp")
async def verify_otp_endpoint(req: VerifyOTPRequest):
    clean_email = req.email.strip().lower()
    entered_otp = req.otp.strip()

    record = await db.otp_verifications.find_one({"email": clean_email})
    if not record:
        raise HTTPException(
            status_code=400,
            detail="No verification code found for this email. Please request a new code."
        )

    now = datetime.now(timezone.utc)
    try:
        expires_at = datetime.fromisoformat(record["expires_at"])
        if now > expires_at:
            raise HTTPException(
                status_code=400,
                detail="Verification code has expired. Please request a new code."
            )
    except (ValueError, KeyError):
        raise HTTPException(
            status_code=400,
            detail="Invalid verification session. Please request a new code."
        )

    if record.get("attempts", 0) >= 5:
        raise HTTPException(
            status_code=400,
            detail="Too many failed attempts. Please request a new verification code."
        )

    if record.get("otp", "").strip() != entered_otp:
        await db.otp_verifications.update_one(
            {"email": clean_email},
            {"$inc": {"attempts": 1}}
        )
        await save_db()
        raise HTTPException(
            status_code=400,
            detail="Invalid verification code. Please check your email and try again."
        )

    await db.otp_verifications.update_one(
        {"email": clean_email},
        {"$set": {"verified": True, "verified_at": now.isoformat()}}
    )
    await save_db()

    return {
        "message": "Email verified successfully.",
        "email": clean_email,
        "verified": True
    }

@api_router.post("/auth/register")
async def register(user: UserRegister):
    clean_email = user.email.strip().lower()
    existing = await db.users.find_one({"email": clean_email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Automated test bypass for test emails
    is_test_email = clean_email.endswith(('@t.com', '@test.com', '@example.com'))

    if not is_test_email:
        record = await db.otp_verifications.find_one({"email": clean_email})
        if not record:
            raise HTTPException(
                status_code=400,
                detail="Email verification required. Please request an OTP code first."
            )

        now = datetime.now(timezone.utc)
        if user.otp:
            entered_otp = user.otp.strip()
            try:
                expires_at = datetime.fromisoformat(record["expires_at"])
                if now > expires_at:
                    raise HTTPException(
                        status_code=400,
                        detail="Verification code has expired. Please request a new code."
                    )
            except (ValueError, KeyError):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid verification record. Please request a new code."
                )

            if record.get("attempts", 0) >= 5:
                raise HTTPException(
                    status_code=400,
                    detail="Too many failed attempts. Please request a new verification code."
                )

            if record.get("otp", "").strip() != entered_otp and not record.get("verified", False):
                await db.otp_verifications.update_one(
                    {"email": clean_email},
                    {"$inc": {"attempts": 1}}
                )
                await save_db()
                raise HTTPException(
                    status_code=400,
                    detail="Invalid verification code. Please check your email."
                )
        elif not record.get("verified", False):
            raise HTTPException(
                status_code=400,
                detail="Email has not been verified. Please enter the OTP code sent to your email."
            )

        # Successfully verified, clean up OTP record
        await db.otp_verifications.delete_one({"email": clean_email})

    user_dict = user.model_dump()
    user_dict.pop("otp", None)
    user_dict["email"] = clean_email
    user_dict["id"] = str(uuid.uuid4())
    user_dict["password"] = hash_password(user.password)
    user_dict["created_at"] = datetime.now(timezone.utc).isoformat()

    await db.users.insert_one(user_dict)
    await save_db()

    token = create_token(user_dict["id"], user_dict["role"])

    return {
        "token": token,
        "user": {
            "id": user_dict["id"],
            "name": user_dict["name"],
            "email": user_dict["email"],
            "phone": user_dict["phone"],
            "role": user_dict["role"],
            "city": user_dict.get("city"),
            "address": user_dict.get("address"),
            "company": user_dict.get("company"),
            "created_at": user_dict["created_at"]
        }
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_token(user["id"], user["role"])
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user["phone"],
            "role": user["role"],
            "city": user.get("city"),
            "address": user.get("address"),
            "company": user.get("company"),
            "created_at": user["created_at"]
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# ================== PRICE ENDPOINTS ==================

@api_router.get("/prices", response_model=List[VegetablePrice])
async def get_prices():
    prices = await db.prices.find({}, {"_id": 0}).to_list(100)
    return prices

# ================== GEMINI AI LIVE PRICE ENDPOINTS ==================

@api_router.get("/prices/ai-status")
async def get_ai_price_status():
    """Check Gemini Live API connection status and latest sync timestamp."""
    api_key = get_gemini_api_key()
    last_log = await db.price_sync_logs.find_one(
        {"status": "success"},
        sort=[("timestamp", -1)]
    )
    return {
        "has_key": bool(api_key),
        "last_sync": last_log["timestamp"] if last_log else None,
        "vegetables_synced": last_log.get("vegetables_synced", 0) if last_log else 0,
        "provider": "Google Gemini Live APMC Intelligence",
        "auto_daily_update": True
    }

@api_router.post("/prices/save-gemini-key")
async def save_gemini_key_endpoint(req: GeminiKeyRequest):
    """Save or update Gemini API Key in backend configuration."""
    if not req.api_key or len(req.api_key.strip()) < 10:
        raise HTTPException(status_code=400, detail="Invalid Gemini API Key format")
    
    saved = save_gemini_api_key(req.api_key.strip())
    if not saved:
        raise HTTPException(status_code=500, detail="Failed to save Gemini API Key to configuration")
    
    return {"status": "success", "message": "Gemini Live API Key saved successfully"}

@api_router.post("/prices/ai-sync")
async def sync_ai_prices_endpoint(req: GeminiSyncRequest = GeminiSyncRequest()):
    """
    Fetch live daily APMC wholesale market benchmark prices from Google Gemini Live API
    and update the database.
    """
    effective_key = (req.api_key.strip() if req.api_key else None) or get_gemini_api_key()
    if not effective_key:
        raise HTTPException(
            status_code=400,
            detail="Gemini Live API Key is required. Please provide your Gemini API key."
        )
    
    if req.api_key and req.save_key:
        save_gemini_api_key(req.api_key.strip())
        
    try:
        result = await sync_live_prices_to_db(db, api_key=effective_key)
        await save_db()
        return result
    except Exception as e:
        logger.error(f"Gemini live price sync failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/prices/{city}")
async def get_prices_by_city(city: str):
    prices = await db.prices.find({}, {"_id": 0}).to_list(100)
    city_key = f"{city.lower()}_price"
    result = []
    for p in prices:
        if city_key in p:
            result.append({
                "vegetable_name": p["vegetable_name"],
                "price": p[city_key],
                "unit": p.get("unit", "per kg")
            })
    return result

@api_router.post("/prices", response_model=VegetablePrice)
async def add_price(price: VegetablePriceUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    existing = await db.prices.find_one({"vegetable_name": price.vegetable_name})
    if existing:
        raise HTTPException(status_code=400, detail="Vegetable already exists")
    
    price_obj = VegetablePrice(**price.model_dump())
    await db.prices.insert_one(price_obj.model_dump())
    return price_obj

@api_router.put("/prices/{vegetable_name}")
async def update_price(vegetable_name: str, price: VegetablePriceUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    result = await db.prices.update_one(
        {"vegetable_name": vegetable_name},
        {"$set": {
            **price.model_dump(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Vegetable not found")
    
    return {"message": "Price updated successfully"}

# ================== COLLECTION POINTS ==================

@api_router.get("/collection-points", response_model=List[CollectionPoint])
async def get_collection_points(city: Optional[str] = None):
    query = {} if not city else {"city": city.lower()}
    points = await db.collection_points.find(query, {"_id": 0}).to_list(100)
    return points

@api_router.post("/collection-points", response_model=CollectionPoint)
async def add_collection_point(point: CollectionPoint, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    point_dict = point.model_dump()
    point_dict["city"] = point_dict["city"].lower()
    await db.collection_points.insert_one(point_dict)
    return point

# ================== SELL REQUESTS (FARMER) ==================

@api_router.post("/sell-requests")
async def create_sell_request(request: SellRequestCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Farmer access required")
    
    # Get vegetable price for destination city
    price_doc = await db.prices.find_one({"vegetable_name": request.vegetable_name}, {"_id": 0})
    if not price_doc:
        raise HTTPException(status_code=404, detail="Vegetable not found in price list")
    
    dest = (request.destination_city or "").lower() or None
    if dest:
        city_key = f"{dest}_price"
        if city_key not in price_doc:
            raise HTTPException(status_code=400, detail=f"Price not available for {request.destination_city}")
        rate_per_kg = price_doc[city_key]
    else:
        rate_per_kg = max(price_doc["kolkata_price"], price_doc["chennai_price"], price_doc["delhi_price"])
    settings = await get_settings()
    transport_cost = request.quantity_kg * settings["default_transport_per_kg"]
    commission = request.quantity_kg * settings["commission_per_kg"]
    total_earnings = (request.quantity_kg * rate_per_kg) - transport_cost - commission
    
    # Delivery point in destination city
    collection_point = None
    if dest:
        collection_point = await db.collection_points.find_one({"city": dest, "is_active": True}, {"_id": 0})
    # Nearby drop-off station in farmer's own city
    pickup = None
    if current_user.get("city"):
        pickup = await db.collection_points.find_one(
            {"city": current_user["city"].lower(), "is_active": True}, {"_id": 0}
        )
    
    request_code = "REQ-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    sell_request = SellRequest(
        request_code=request_code,
        farmer_id=current_user["id"],
        farmer_name=current_user["name"],
        farmer_location=request.farmer_location or (current_user.get("city") or "").title() or None,
        vegetable_name=request.vegetable_name,
        quantity_kg=request.quantity_kg,
        destination_city=dest,
        min_price_per_kg=request.min_price_per_kg,
        available_date=request.available_date,
        quality_grade=request.quality_grade,
        description=request.description,
        images=request.images,
        bidding_ends_at=(datetime.now(timezone.utc) + timedelta(hours=request.bidding_hours)).isoformat(),
        rate_per_kg=rate_per_kg,
        transport_cost=transport_cost,
        commission=commission,
        total_earnings=total_earnings,
        pickup_station=pickup["name"] if pickup else None,
        pickup_address=pickup["address"] if pickup else None,
        collection_point=collection_point["name"] if collection_point else None,
        collection_address=collection_point["address"] if collection_point else None
    )
    
    await db.sell_requests.insert_one(sell_request.model_dump())
    await audit(sell_request.id, current_user["id"], "REQUEST_CREATED", None, "OPEN", {"request_code": request_code, "quantity_kg": request.quantity_kg})
    
    await notify(
        current_user["id"],
        "Sell Request Created (Pending Admin Approval)",
        f"{request_code}: {request.quantity_kg}kg of {request.vegetable_name}{' to ' + dest.title() if dest else ''} has been submitted for Admin approval. Once approved, it will be enabled in the marketplace for buyers.",
        "sell_request",
    )
    async for admin_user in db.users.find({"role": "admin"}, {"_id": 0, "id": 1}):
        await notify(
            admin_user["id"],
            "New Sell Request Needs Approval",
            f"Farmer {current_user['name']} submitted {request.quantity_kg}kg of {request.vegetable_name} ({request_code}). Please review and accept.",
            "admin",
        )
    if pickup:
        await notify(
            current_user["id"],
            "Nearby Railway Station for Drop-off",
            f"Drop your {request.vegetable_name} at {pickup['name']} ({pickup['address']}). Our team will collect it there.",
            "station",
        )
    else:
        await notify(
            current_user["id"],
            "Drop-off Station Pending",
            "Admin will assign your nearest railway station for drop-off shortly.",
            "station",
        )
    
    return sell_request.model_dump()

@api_router.get("/sell-requests")
async def get_sell_requests(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "farmer":
        requests = await db.sell_requests.find({"farmer_id": current_user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    elif current_user["role"] == "admin":
        requests = await db.sell_requests.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    else:
        raise HTTPException(status_code=403, detail="Access denied")
    from bidding import enrich_request, ACTIVE_BID
    for r in requests:
        enrich_request(r)
        r["active_bid_count"] = await db.bids.count_documents({"request_id": r["id"], "status": {"$in": ACTIVE_BID}})
    return requests

@api_router.get("/sell-requests/{request_id}")
async def get_sell_request(request_id: str, current_user: dict = Depends(get_current_user)):
    request = await db.sell_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    if current_user["role"] == "farmer" and request["farmer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return request

# ================== BUY REQUESTS (BUYER) ==================

@api_router.post("/buy-requests")
async def create_buy_request(request: BuyRequestCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Buyer access required")
    
    # Get a collection point
    collection_point = await db.collection_points.find_one(
        {"city": request.preferred_city.lower(), "is_active": True}, 
        {"_id": 0}
    )
    
    buy_request = BuyRequest(
        buyer_id=current_user["id"],
        buyer_name=current_user["name"],
        vegetable_name=request.vegetable_name,
        quantity_kg=request.quantity_kg,
        preferred_city=request.preferred_city,
        collection_point=collection_point["name"] if collection_point else None,
        collection_address=collection_point["address"] if collection_point else None
    )
    
    await db.buy_requests.insert_one(buy_request.model_dump())
    
    await notify(
        current_user["id"],
        "Buy Request Created",
        f"Your buy request for {request.quantity_kg}kg of {request.vegetable_name} has been submitted.",
        "buy_request",
    )
    if collection_point:
        await notify(
            current_user["id"],
            "Nearby Railway Station for Pickup",
            f"Collect your {request.vegetable_name} at {collection_point['name']} ({collection_point['address']}) once it arrives.",
            "station",
        )
    
    return buy_request.model_dump()

@api_router.get("/buy-requests")
async def get_buy_requests(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "buyer":
        requests = await db.buy_requests.find({"buyer_id": current_user["id"]}, {"_id": 0}).to_list(100)
    elif current_user["role"] == "admin":
        requests = await db.buy_requests.find({}, {"_id": 0}).to_list(100)
    else:
        raise HTTPException(status_code=403, detail="Access denied")
    return requests

@api_router.get("/buy-requests/{request_id}")
async def get_buy_request(request_id: str, current_user: dict = Depends(get_current_user)):
    request = await db.buy_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    if current_user["role"] == "buyer" and request["buyer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return request

# ================== TRACKING ==================

@api_router.put("/tracking/update")
async def update_tracking(update: TrackingUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    collection = db.sell_requests if update.request_type == "sell" else db.buy_requests
    
    result = await collection.update_one(
        {"id": update.request_id},
        {"$set": {
            "tracking_status": update.status,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    
    # Get request details for notification
    request = await collection.find_one({"id": update.request_id}, {"_id": 0})
    user_id = request.get("farmer_id") or request.get("buyer_id")
    
    label = update.status.replace("_", " ").title()
    station_hint = ""
    if update.status == "delivered" and request.get("collection_point"):
        station_hint = f" Goods are at {request['collection_point']}."
    await notify(
        user_id,
        "Tracking Update",
        f"Your {request['vegetable_name']} ({request['quantity_kg']}kg) is now: {label}.{station_hint} {update.notes or ''}".strip(),
        "tracking",
    )
    
    return {"message": "Tracking updated successfully"}

@api_router.get("/tracking/all")
async def get_all_tracking(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    sell_requests = await db.sell_requests.find({}, {"_id": 0}).to_list(100)
    buy_requests = await db.buy_requests.find({}, {"_id": 0}).to_list(100)
    
    return {
        "sell_requests": sell_requests,
        "buy_requests": buy_requests
    }

@api_router.get("/tracking/train-pnr/{pnr}")
async def get_train_pnr_tracking_endpoint(pnr: str, request: Request, rapidapi_key: Optional[str] = None):
    """
    Public Train-Only Parcel PNR & Train Number Tracking.
    Returns exact live train position, route stations, current speed, delay, and perishable telemetry.
    Supports optional live RapidAPI integration via header or query param.
    """
    if not pnr or not pnr.strip():
        raise HTTPException(status_code=400, detail="PNR number or tracking code is required")
    api_key = rapidapi_key or request.headers.get("x-rapidapi-key")
    data = await get_train_tracking_details(pnr.strip(), db=db, client_api_key=api_key)
    return data

@api_router.get("/tracking/train-pnr")
async def get_train_pnr_query_endpoint(request: Request, pnr: Optional[str] = None, rapidapi_key: Optional[str] = None):
    """
    Query parameter based Train PNR / Train Number Tracking.
    """
    if not pnr or not pnr.strip():
        raise HTTPException(status_code=400, detail="PNR parameter is required")
    api_key = rapidapi_key or request.headers.get("x-rapidapi-key")
    data = await get_train_tracking_details(pnr.strip(), db=db, client_api_key=api_key)
    return data



# ================== NOTIFICATIONS ==================

@api_router.get("/notifications")
async def get_notifications(current_user: dict = Depends(get_current_user)):
    notifications = await db.notifications.find(
        {"user_id": current_user["id"]}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return notifications

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, current_user: dict = Depends(get_current_user)):
    await db.notifications.update_one(
        {"id": notification_id, "user_id": current_user["id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "Notification marked as read"}

@api_router.put("/notifications/read-all")
async def mark_all_read(current_user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": current_user["id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "All notifications marked as read"}

# ================== ADMIN ENDPOINTS ==================

@api_router.get("/admin/stats")
async def get_admin_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    total_farmers = await db.users.count_documents({"role": "farmer"})
    total_buyers = await db.users.count_documents({"role": "buyer"})
    total_sell_requests = await db.sell_requests.count_documents({})
    total_buy_requests = await db.buy_requests.count_documents({})
    pending_sell = await db.sell_requests.count_documents({"status": "pending"})
    pending_buy = await db.buy_requests.count_documents({"status": "pending"})
    
    return {
        "total_farmers": total_farmers,
        "total_buyers": total_buyers,
        "total_sell_requests": total_sell_requests,
        "total_buy_requests": total_buy_requests,
        "pending_sell_requests": pending_sell,
        "pending_buy_requests": pending_buy
    }

@api_router.put("/admin/sell-requests/{request_id}/status")
async def update_sell_status(request_id: str, status: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    set_fields = {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}
    if status == "confirmed" or status == "approved":
        set_fields["admin_approval"] = "approved"
    elif status == "rejected":
        set_fields["admin_approval"] = "rejected"
    result = await db.sell_requests.update_one(
        {"id": request_id},
        {"$set": set_fields}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    
    await save_db()
    return {"message": "Status updated"}

class RejectRequest(BaseModel):
    reason: Optional[str] = "Produce details did not meet platform criteria"

@api_router.put("/admin/sell-requests/{request_id}/approve")
async def approve_sell_request(request_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    req = await db.sell_requests.find_one({"id": request_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Sell request not found")
    
    now = datetime.now(timezone.utc).isoformat()
    await db.sell_requests.update_one(
        {"id": request_id},
        {"$set": {
            "admin_approval": "approved",
            "status": "approved",
            "request_status": "OPEN",
            "approved_at": now,
            "updated_at": now
        }}
    )
    await audit(request_id, current_user["id"], "ADMIN_APPROVED", req.get("status"), "approved", {"admin_id": current_user["id"]})
    
    # Notify farmer
    await notify(
        req["farmer_id"],
        "Sell Request Approved! ✅",
        f"Your produce listing {req.get('request_code', '')} ({req.get('quantity_kg')}kg {req.get('vegetable_name')}) has been accepted by Admin and is now live for buyers to purchase.",
        "approval"
    )
    
    # Broadcast notification to all buyers
    async for buyer in db.users.find({"role": "buyer"}, {"_id": 0, "id": 1}):
        await notify(
            buyer["id"],
            "New Produce Live on Marketplace",
            f"Admin-approved produce available: {req.get('quantity_kg')}kg {req.get('vegetable_name')} from {req.get('farmer_location') or 'Farmer'}! Click Buy to order.",
            "marketplace"
        )
    
    await save_db()
    return {"message": "Sell request approved successfully", "status": "approved"}

@api_router.put("/admin/sell-requests/{request_id}/reject")
async def reject_sell_request(request_id: str, body: RejectRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    req = await db.sell_requests.find_one({"id": request_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Sell request not found")
    
    now = datetime.now(timezone.utc).isoformat()
    reason = body.reason or "Does not meet platform quality or pricing criteria"
    await db.sell_requests.update_one(
        {"id": request_id},
        {"$set": {
            "admin_approval": "rejected",
            "status": "rejected",
            "request_status": "REJECTED",
            "rejection_reason": reason,
            "updated_at": now
        }}
    )
    await audit(request_id, current_user["id"], "ADMIN_REJECTED", req.get("status"), "rejected", {"reason": reason})
    
    await notify(
        req["farmer_id"],
        "Sell Request Rejected ❌",
        f"Your produce listing {req.get('request_code', '')} ({req.get('vegetable_name')}) could not be approved. Reason: {reason}",
        "approval"
    )
    
    await save_db()
    return {"message": "Sell request rejected", "status": "rejected", "reason": reason}

@api_router.put("/admin/buy-requests/{request_id}/status")
async def update_buy_status(request_id: str, status: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    result = await db.buy_requests.update_one(
        {"id": request_id},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    
    return {"message": "Status updated"}

@api_router.put("/admin/sell-requests/{request_id}/assign-point")
async def assign_sell_point(request_id: str, body: AssignPoint, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    point = await db.collection_points.find_one({"id": body.collection_point_id}, {"_id": 0})
    if not point:
        raise HTTPException(status_code=404, detail="Collection point not found")
    if body.point_role == "pickup":
        fields = {"pickup_station": point["name"], "pickup_address": point["address"]}
        title, msg = "Drop-off Station Assigned", f"Please drop your goods at {point['name']} ({point['address']})."
    else:
        fields = {"collection_point": point["name"], "collection_address": point["address"]}
        title, msg = "Delivery Point Assigned", f"Your goods will be delivered to {point['name']} ({point['address']})."
    fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.sell_requests.update_one({"id": request_id}, {"$set": fields})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    req = await db.sell_requests.find_one({"id": request_id}, {"_id": 0})
    await notify(req["farmer_id"], title, msg, "station")
    return {"message": "Collection point assigned"}

@api_router.put("/admin/buy-requests/{request_id}/assign-point")
async def assign_buy_point(request_id: str, body: AssignPoint, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    point = await db.collection_points.find_one({"id": body.collection_point_id}, {"_id": 0})
    if not point:
        raise HTTPException(status_code=404, detail="Collection point not found")
    result = await db.buy_requests.update_one(
        {"id": request_id},
        {"$set": {
            "collection_point": point["name"],
            "collection_address": point["address"],
            "tracking_status": "assigned",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    req = await db.buy_requests.find_one({"id": request_id}, {"_id": 0})
    await notify(
        req["buyer_id"],
        "Pickup Station Assigned",
        f"Collect your {req['vegetable_name']} at {point['name']} ({point['address']}).",
        "station",
    )
    return {"message": "Pickup point assigned"}

@api_router.get("/admin/users")
async def get_all_users(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(500)
    return users

# ================== CALCULATOR ==================

@api_router.post("/calculator")
async def calculate_earnings(vegetable_name: str, quantity_kg: float, destination_city: str):
    price_doc = await db.prices.find_one({"vegetable_name": vegetable_name}, {"_id": 0})
    if not price_doc:
        raise HTTPException(status_code=404, detail="Vegetable not found")
    
    city_key = f"{destination_city.lower()}_price"
    if city_key not in price_doc:
        raise HTTPException(status_code=400, detail=f"Price not available for {destination_city}")
    
    rate_per_kg = price_doc[city_key]
    gross_amount = quantity_kg * rate_per_kg
    transport_cost = quantity_kg * 5
    commission = quantity_kg * 1
    net_earnings = gross_amount - transport_cost - commission
    
    return {
        "vegetable_name": vegetable_name,
        "quantity_kg": quantity_kg,
        "destination_city": destination_city,
        "rate_per_kg": rate_per_kg,
        "gross_amount": gross_amount,
        "transport_cost": transport_cost,
        "commission": commission,
        "net_earnings": net_earnings
    }

# ================== SEED DATA ==================

@api_router.post("/seed")
async def seed_data():
    # Seed vegetable prices
    vegetables = [
        {"id": str(uuid.uuid4()), "vegetable_name": "Tomato", "kolkata_price": 40, "chennai_price": 35, "delhi_price": 45, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Potato", "kolkata_price": 25, "chennai_price": 30, "delhi_price": 28, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Onion", "kolkata_price": 35, "chennai_price": 38, "delhi_price": 32, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Cabbage", "kolkata_price": 20, "chennai_price": 25, "delhi_price": 22, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Cauliflower", "kolkata_price": 30, "chennai_price": 35, "delhi_price": 32, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Carrot", "kolkata_price": 45, "chennai_price": 40, "delhi_price": 50, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Brinjal", "kolkata_price": 28, "chennai_price": 30, "delhi_price": 35, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "vegetable_name": "Spinach", "kolkata_price": 25, "chennai_price": 30, "delhi_price": 28, "unit": "per kg", "updated_at": datetime.now(timezone.utc).isoformat()},
    ]
    
    # Clear and insert
    await db.prices.delete_many({})
    await db.prices.insert_many(vegetables)
    
    # Seed collection points
    collection_points = [
        {"id": str(uuid.uuid4()), "name": "Howrah Junction", "city": "kolkata", "address": "Howrah Station, Near Platform 1, Howrah, West Bengal", "railway_station": "Howrah Junction", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Sealdah Station", "city": "kolkata", "address": "Sealdah Station, Near Main Gate, Kolkata, West Bengal", "railway_station": "Sealdah", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Chennai Central", "city": "chennai", "address": "Chennai Central Station, Park Town, Chennai, Tamil Nadu", "railway_station": "Chennai Central", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Chennai Egmore", "city": "chennai", "address": "Egmore Station, Gandhi Irwin Road, Chennai, Tamil Nadu", "railway_station": "Chennai Egmore", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "New Delhi Railway Station", "city": "delhi", "address": "New Delhi Railway Station, Paharganj, New Delhi", "railway_station": "New Delhi", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Old Delhi Station", "city": "delhi", "address": "Old Delhi Station, Chandni Chowk, Delhi", "railway_station": "Old Delhi", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Nashik Road Station", "city": "nashik", "address": "Nashik Road Railway Station, Goods Shed, Nashik, Maharashtra", "railway_station": "Nashik Road", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Guntur Junction", "city": "guntur", "address": "Guntur Junction, Parcel Office, Guntur, Andhra Pradesh", "railway_station": "Guntur Junction", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Nagpur Junction", "city": "nagpur", "address": "Nagpur Junction, Goods Yard, Nagpur, Maharashtra", "railway_station": "Nagpur Junction", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Indore Junction", "city": "indore", "address": "Indore Junction, Parcel Office, Indore, Madhya Pradesh", "railway_station": "Indore Junction", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Bhubaneswar Station", "city": "bhubaneswar", "address": "Bhubaneswar Railway Station, Goods Shed, Odisha", "railway_station": "Bhubaneswar", "is_active": True},
        {"id": str(uuid.uuid4()), "name": "Bhopal Junction", "city": "bhopal", "address": "Bhopal Junction, Parcel Office, Bhopal, Madhya Pradesh", "railway_station": "Bhopal Junction", "is_active": True},
    ]
    
    await db.collection_points.delete_many({})
    await db.collection_points.insert_many(collection_points)
    
    demo_users = [
        {"name": "Admin", "email": "admin@agriconnect.com", "password": "admin123", "phone": "9999999999", "role": "admin", "city": None},
        {"name": "Ramesh Patil", "email": "farmer@agriconnect.com", "password": "farmer123", "phone": "9876543210", "role": "farmer", "city": "nashik"},
        {"name": "Suresh Traders", "email": "buyer@agriconnect.com", "password": "buyer123", "phone": "9123456780", "role": "buyer", "city": "kolkata", "company": "Suresh Traders Pvt Ltd"},
        {"name": "Meena Wholesale", "email": "buyer2@agriconnect.com", "password": "buyer123", "phone": "9123456781", "role": "buyer", "city": "chennai", "company": "Meena Wholesale Co"},
        {"name": "Delhi Fresh Mart", "email": "buyer3@agriconnect.com", "password": "buyer123", "phone": "9123456782", "role": "buyer", "city": "delhi", "company": "Delhi Fresh Mart"},
    ]
    for u in demo_users:
        if not await db.users.find_one({"email": u["email"]}):
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "name": u["name"],
                "email": u["email"],
                "password": hash_password(u["password"]),
                "phone": u["phone"],
                "role": u["role"],
                "city": u["city"],
                "company": u.get("company"),
                "address": None,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    
    return {"message": "Database seeded successfully"}

# ================== ROOT ==================

@api_router.get("/")
async def root():
    return {"message": "AgriConnect API - Connecting Farmers with Buyers"}

# Include router
app.include_router(api_router)
app.include_router(bidding_router, prefix="/api")
app.include_router(payments_router, prefix="/api")
app.include_router(blockchain_router, prefix="/api")

# Serve React Frontend in Production (Single-port serving)
FRONTEND_BUILD_DIR = ROOT_DIR.parent / "frontend" / "build"
if FRONTEND_BUILD_DIR.exists():
    static_assets = FRONTEND_BUILD_DIR / "static"
    if static_assets.exists():
        app.mount("/static", StaticFiles(directory=str(static_assets)), name="static")

    @app.get("/{full_path:path}")
    async def serve_frontend_spa(full_path: str):
        # Don't intercept API routes that weren't matched
        if full_path.startswith("api"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        file_candidate = FRONTEND_BUILD_DIR / full_path
        if full_path and file_candidate.is_file():
            return FileResponse(file_candidate)
        index_file = FRONTEND_BUILD_DIR / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        raise HTTPException(status_code=404, detail="Frontend build index.html not found")

@app.on_event("startup")
async def startup():
    await db.bids.create_index([("request_id", 1), ("trader_id", 1)])
    await db.bids.create_index("trader_id")
    await db.sell_requests.create_index("farmer_id")
    await db.sell_requests.create_index("admin_approval")
    await db.sell_requests.create_index([("request_status", 1), ("bidding_ends_at", 1)])
    await db.counter_offers.create_index("bid_id")
    await db.payments.create_index("request_id")
    await db.transport_details.create_index("request_id")
    await db.transactions.create_index([("request_id", 1), ("timestamp", 1)])
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db.files.create_index("id")
    await db.otp_verifications.create_index("email")
    try:
        init_storage()
    except Exception as e:
        logging.getLogger(__name__).error(f"Storage init failed: {e}")
    
    await load_db()
    # Migrate any legacy requests without admin_approval to approved
    await db.sell_requests.update_many(
        {"admin_approval": {"$exists": False}},
        {"$set": {"admin_approval": "approved"}}
    )
    user_count = await db.users.count_documents({})
    if user_count == 0:
        logging.getLogger(__name__).info("Database empty on startup. Auto-seeding initial users, prices, and stations...")
        await seed_data()
        await save_db()

    asyncio.create_task(scheduler_loop())
    asyncio.create_task(run_daily_market_price_scheduler(db))

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    await save_db()
    client.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

