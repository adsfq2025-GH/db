import os
import uuid
import bcrypt
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional
from fastapi import Request, HTTPException, Depends
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]

SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'noreply@diamond-booking.com')


def now_utc():
    return datetime.now(timezone.utc)


def new_id(prefix=""):
    return f"{prefix}{uuid.uuid4().hex}"


def iso(dt: datetime):
    return dt.isoformat()


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8'), bcrypt.gensalt(rounds=12)).decode('utf-8')


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False


async def create_session(user_id: str, impersonator_id: Optional[str] = None) -> str:
    token = new_id("sess_")
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": token,
        "impersonator_id": impersonator_id,
        "expires_at": iso(now_utc() + timedelta(days=7)),
        "created_at": iso(now_utc()),
    })
    return token


def _extract_token(request: Request) -> Optional[str]:
    auth = request.headers.get("Authorization")
    if auth and auth.startswith("Bearer "):
        return auth.split(" ", 1)[1]
    return request.cookies.get("session_token")


async def get_session(request: Request) -> Optional[dict]:
    token = _extract_token(request)
    if not token:
        return None
    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        return None
    exp = sess.get("expires_at")
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now_utc():
        return None
    return sess


async def get_current_user(request: Request) -> dict:
    sess = await get_session(request)
    if not sess:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user = await db.users.find_one({"id": sess["user_id"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account disabled")
    user["_impersonator_id"] = sess.get("impersonator_id")
    return user


async def get_current_user_optional(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except HTTPException:
        return None


async def require_owner(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] not in ("OWNER", "ADMIN", "STAFF", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Forbidden")
    return user


async def require_super_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "SUPER_ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden: Super Admin only")
    return user


async def audit_log(user_id: Optional[str], action: str, target_type: str = "", target_id: str = "",
                    metadata: dict = None, ip: str = None):
    await db.audit_logs.insert_one({
        "id": new_id("log_"),
        "user_id": user_id,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "metadata": metadata or {},
        "ip_address": ip,
        "created_at": iso(now_utc()),
    })


async def get_user_business(user: dict) -> Optional[dict]:
    if not user.get("business_id"):
        return None
    return await db.businesses.find_one({"id": user["business_id"]}, {"_id": 0})


PLAN_LIMITS = {
    "FREE": {"max_staff": 1, "max_services": 3, "max_bookings": 20},
    "STARTER": {"max_staff": 3, "max_services": 10, "max_bookings": 100},
    "PROFESSIONAL": {"max_staff": 10, "max_services": 9999, "max_bookings": 999999},
    "ENTERPRISE": {"max_staff": 9999, "max_services": 9999, "max_bookings": 999999},
}


async def get_plan_for_business(business_id: str) -> str:
    sub = await db.subscriptions.find_one({"business_id": business_id}, {"_id": 0})
    if sub and sub.get("status") in ("ACTIVE", "TRIALING"):
        return sub.get("plan", "FREE")
    return "FREE"
