import os
import re
import httpx
from datetime import timedelta
from fastapi import APIRouter, Request, Response, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from deps import (db, new_id, now_utc, iso, hash_password, verify_password,
                  create_session, get_current_user, get_session, audit_log)
from emails import email_welcome, email_verify, email_reset

router = APIRouter(prefix="/api/auth")


class RegisterReq(BaseModel):
    name: str
    email: EmailStr
    password: str


class LoginReq(BaseModel):
    email: EmailStr
    password: str


def slugify(text: str) -> str:
    s = re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')
    return s or "business"


async def unique_slug(base: str) -> str:
    slug = base
    i = 1
    while await db.businesses.find_one({"slug": slug}):
        i += 1
        slug = f"{base}-{i}"
    return slug


def public_user(u: dict) -> dict:
    return {k: v for k, v in u.items() if k not in ("password_hash", "_id")}


@router.post("/register")
async def register(req: RegisterReq):
    existing = await db.users.find_one({"email": req.email.lower()})
    if existing:
        raise HTTPException(400, "An account with this email already exists")
    uid = new_id("user_")
    user = {
        "id": uid,
        "email": req.email.lower(),
        "password_hash": hash_password(req.password),
        "name": req.name,
        "role": "OWNER",
        "email_verified": False,
        "image": None,
        "is_active": True,
        "business_id": None,
        "last_login_at": iso(now_utc()),
        "created_at": iso(now_utc()),
        "updated_at": iso(now_utc()),
    }
    await db.users.insert_one(user)
    token = await create_session(uid)
    await audit_log(uid, "USER_REGISTERED", "User", uid, {"email": req.email})
    await email_welcome(req.email, req.name)
    return {"success": True, "data": {"token": token, "user": public_user(user)}}


@router.post("/login")
async def login(req: LoginReq, request: Request):
    user = await db.users.find_one({"email": req.email.lower()})
    if not user or not user.get("password_hash") or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    if not user.get("is_active", True):
        raise HTTPException(403, "Your account has been disabled. Contact support.")
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login_at": iso(now_utc())}})
    ip = request.client.host if request.client else None
    await db.login_history.insert_one({"user_id": user["id"], "ip": ip, "at": iso(now_utc())})
    token = await create_session(user["id"])
    await audit_log(user["id"], "USER_LOGIN", "User", user["id"], {}, ip)
    return {"success": True, "data": {"token": token, "user": public_user(user)}}


@router.post("/session")
async def google_session(request: Request, response: Response):
    # REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(400, "Missing session_id")
    async with httpx.AsyncClient() as cx:
        r = await cx.get("https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                         headers={"X-Session-ID": session_id})
    if r.status_code != 200:
        raise HTTPException(401, "Invalid session")
    data = r.json()
    email = data["email"].lower()
    user = await db.users.find_one({"email": email})
    if not user:
        uid = new_id("user_")
        user = {
            "id": uid, "email": email, "password_hash": None, "name": data.get("name", email),
            "role": "OWNER", "email_verified": True, "image": data.get("picture"),
            "is_active": True, "business_id": None, "last_login_at": iso(now_utc()),
            "created_at": iso(now_utc()), "updated_at": iso(now_utc()),
        }
        await db.users.insert_one(user)
        await audit_log(uid, "USER_REGISTERED", "User", uid, {"email": email, "via": "google"})
        await email_welcome(email, user["name"])
    else:
        await db.users.update_one({"id": user["id"]}, {"$set": {"last_login_at": iso(now_utc()), "email_verified": True}})
    token = data.get("session_token") or new_id("sess_")
    await db.user_sessions.insert_one({
        "user_id": user["id"], "session_token": token,
        "expires_at": iso(now_utc() + timedelta(days=7)), "created_at": iso(now_utc()),
    })
    response.set_cookie("session_token", token, httponly=True, secure=True, samesite="none", path="/", max_age=7*24*3600)
    return {"success": True, "data": {"token": token, "user": public_user(user)}}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return {"success": True, "data": public_user(user)}


@router.post("/logout")
async def logout(request: Request, response: Response):
    sess = await get_session(request)
    if sess:
        await db.user_sessions.delete_one({"session_token": sess["session_token"]})
    response.delete_cookie("session_token", path="/")
    return {"success": True}


class ForgotReq(BaseModel):
    email: EmailStr


@router.post("/forgot-password")
async def forgot_password(req: ForgotReq, request: Request):
    user = await db.users.find_one({"email": req.email.lower()})
    if user and user.get("password_hash"):
        token = new_id("rst_")
        await db.password_resets.insert_one({"token": token, "user_id": user["id"], "expires_at": iso(now_utc()+timedelta(hours=2))})
        origin = request.headers.get("origin") or os.environ.get("FRONTEND_URL", "")
        link = f"{origin}/reset-password?token={token}"
        await email_reset(user["email"], user["name"], link)
    return {"success": True, "message": "If an account exists, a reset link has been sent."}


class ResetReq(BaseModel):
    token: str
    password: str


@router.post("/reset-password")
async def reset_password(req: ResetReq):
    rec = await db.password_resets.find_one({"token": req.token})
    if not rec:
        raise HTTPException(400, "Invalid or expired reset link")
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {"password_hash": hash_password(req.password)}})
    await db.password_resets.delete_one({"token": req.token})
    return {"success": True}


@router.get("/verify-email")
async def verify_email(token: str):
    rec = await db.email_verifications.find_one({"token": token})
    if not rec:
        raise HTTPException(400, "Invalid verification link")
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {"email_verified": True}})
    await db.email_verifications.delete_one({"token": token})
    return {"success": True}


class OnboardReq(BaseModel):
    name: str
    industry: str = ""
    phone: str = ""
    business_hours: list = []
    service: dict = {}
    plan: str = "FREE"


@router.post("/onboarding")
async def onboarding(req: OnboardReq, user: dict = Depends(get_current_user)):
    if user.get("business_id"):
        raise HTTPException(400, "Business already set up")
    bid = new_id("biz_")
    slug = await unique_slug(slugify(req.name))
    default_hours = req.business_hours or [
        {"day_of_week": d, "open_time": "09:00", "close_time": "17:00", "is_closed": d in (0, 6)}
        for d in range(7)
    ]
    business = {
        "id": bid, "owner_id": user["id"], "name": req.name, "slug": slug,
        "description": "", "industry": req.industry, "phone": req.phone, "email": user["email"],
        "address": "", "city": "", "state": "", "zip_code": "", "country": "US",
        "logo_url": None, "cover_image_url": None, "timezone": "America/New_York", "currency": "USD",
        "is_active": True, "is_featured": False, "admin_notes": "",
        "primary_color": "#1a1f36", "welcome_message": f"Book your appointment with {req.name}",
        "advance_booking_days": 30, "min_notice_hours": 2, "cancellation_policy": "Please cancel at least 24 hours in advance.",
        "auto_confirm": True, "business_hours": default_hours,
        "created_at": iso(now_utc()), "updated_at": iso(now_utc()),
    }
    await db.businesses.insert_one(business)
    business.pop("_id", None)
    await db.users.update_one({"id": user["id"]}, {"$set": {"business_id": bid}})
    if req.service and req.service.get("name"):
        sid = new_id("svc_")
        await db.services.insert_one({
            "id": sid, "business_id": bid, "name": req.service["name"],
            "description": req.service.get("description", ""), "duration": int(req.service.get("duration", 30)),
            "price": float(req.service.get("price", 0)), "currency": "USD", "color": "#d4a843",
            "is_active": True, "sort_order": 0, "created_at": iso(now_utc()),
        })
    # default subscription (trial)
    await db.subscriptions.insert_one({
        "id": new_id("sub_"), "user_id": user["id"], "business_id": bid,
        "stripe_customer_id": None, "stripe_subscription_id": None,
        "plan": req.plan if req.plan != "FREE" else "FREE",
        "status": "TRIALING" if req.plan != "FREE" else "ACTIVE",
        "current_period_start": iso(now_utc()),
        "current_period_end": iso(now_utc()+timedelta(days=14)),
        "cancel_at_period_end": False,
        "created_at": iso(now_utc()), "updated_at": iso(now_utc()),
    })
    await audit_log(user["id"], "BUSINESS_CREATED", "Business", bid, {"name": req.name})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return {"success": True, "data": {"business": business, "user": updated}}
