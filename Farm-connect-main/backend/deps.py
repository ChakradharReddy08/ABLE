import os
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException
import json
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = (os.environ.get('MONGO_URL') or '').strip()
db_name = os.environ.get('DB_NAME', 'agriconnect')

client = None
is_mock_db = False

if mongo_url:
    try:
        from motor.motor_asyncio import AsyncIOMotorClient
        client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=1500)
    except Exception:
        client = None

if client is None:
    from mongomock_motor import AsyncMongoMockClient
    client = AsyncMongoMockClient()
    is_mock_db = True

db = client[db_name]

DATA_DIR = ROOT_DIR / 'data'
DATA_FILE = DATA_DIR / 'db_store.json'

async def save_db():
    if not is_mock_db:
        return
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        cols = await db.list_collection_names()
        data = {}
        for col in cols:
            docs = await db[col].find({}, {'_id': 0}).to_list(10000)
            data[col] = docs
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, default=str)
    except Exception as e:
        print(f"save_db error: {e}")

async def load_db():
    if not is_mock_db or not DATA_FILE.exists():
        return
    try:
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
        for col, docs in data.items():
            if docs:
                await db[col].delete_many({})
                await db[col].insert_many(docs)
    except Exception as e:
        print(f"load_db error: {e}")

JWT_SECRET = os.environ.get('JWT_SECRET', 'agriconnect-secret-key-2024-secure-token-32bytes')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0, "password": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def require_role(user: dict, *roles: str):
    if user["role"] not in roles:
        raise HTTPException(status_code=403, detail=f"{' or '.join(r.title() for r in roles)} access required")


async def notify(user_id: str, title: str, message: str, ntype: str):
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "message": message,
        "type": ntype,
        "is_read": False,
        "created_at": now_iso(),
    })


async def audit(request_id: str, user_id: str, action: str, previous_status: str | None, new_status: str | None, metadata: dict | None = None):
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "request_id": request_id,
        "user_id": user_id,
        "action": action,
        "timestamp": now_iso(),
        "previous_status": previous_status,
        "new_status": new_status,
        "metadata": metadata or {},
    })


DEFAULT_SETTINGS = {"key": "pricing", "service_fee_per_kg": 2.0, "default_transport_per_kg": 5.0, "commission_per_kg": 1.0}


async def get_settings() -> dict:
    s = await db.settings.find_one({"key": "pricing"}, {"_id": 0})
    if not s:
        await db.settings.insert_one(dict(DEFAULT_SETTINGS))
        return dict(DEFAULT_SETTINGS)
    return s
