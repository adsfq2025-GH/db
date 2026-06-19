import io
import csv
from datetime import datetime, timezone, timedelta
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
from deps import (db, new_id, now_utc, iso, require_super_admin, create_session,
                  audit_log, get_current_user)
from emails import send_email, email_reset

router = APIRouter(prefix="/api/superadmin")

PLAN_PRICE = {"FREE": 0, "STARTER": 29, "PROFESSIONAL": 59, "ENTERPRISE": 119}


def month_key(dt_str):
    try:
        return dt_str[:7]
    except Exception:
        return ""


# ---------- Overview / Stats ----------
@router.get("/stats")
async def stats(admin: dict = Depends(require_super_admin)):
    businesses = await db.businesses.find({}, {"_id": 0}).to_list(10000)
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(10000)
    bookings = await db.bookings.find({}, {"_id": 0}).to_list(50000)
    customers_count = await db.customers.count_documents({})
    now = now_utc()
    this_month = now.strftime("%Y-%m")
    last_month = (now.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")

    active_paid = [s for s in subs if s.get("status") in ("ACTIVE",) and s.get("plan") != "FREE"]
    mrr = sum(PLAN_PRICE.get(s.get("plan", "FREE"), 0) for s in active_paid)
    arr = mrr * 12
    arpu = (mrr / len(active_paid)) if active_paid else 0
    cancelled_this_month = len([s for s in subs if s.get("status") == "CANCELLED" and month_key(s.get("updated_at", "")) == this_month])
    active_last_month = len([s for s in subs if s.get("plan") != "FREE"])
    churn = (cancelled_this_month / active_last_month * 100) if active_last_month else 0

    new_biz_month = len([b for b in businesses if month_key(b.get("created_at", "")) == this_month])
    bookings_month = len([b for b in bookings if month_key(b.get("created_at", "")) == this_month])

    # 12-month series
    months = [(now.replace(day=1) - timedelta(days=30 * i)).strftime("%Y-%m") for i in range(11, -1, -1)]
    rev_series, signup_series, booking_series = [], [], []
    for m in months:
        m_subs = [s for s in subs if s.get("plan") != "FREE" and month_key(s.get("created_at", "")) <= m and s.get("status") == "ACTIVE"]
        rev_series.append({"month": m, "mrr": sum(PLAN_PRICE.get(s.get("plan"), 0) for s in m_subs)})
        signup_series.append({"month": m, "count": len([b for b in businesses if month_key(b.get("created_at", "")) == m])})
        booking_series.append({"month": m, "count": len([b for b in bookings if month_key(b.get("created_at", "")) == m])})

    dist = defaultdict(int)
    for s in subs:
        dist[s.get("plan", "FREE")] += 1
    distribution = [{"name": k, "value": v} for k, v in dist.items()]

    months6 = months[-6:]
    churn_series = []
    for m in months6:
        c = len([s for s in subs if s.get("status") == "CANCELLED" and month_key(s.get("updated_at", "")) == m])
        churn_series.append({"month": m, "churn": c})

    recent_activity = await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(20)
    # businesses needing attention
    attention = []
    for s in subs:
        if s.get("status") in ("PAST_DUE", "CANCELLED"):
            b = next((x for x in businesses if x["id"] == s.get("business_id")), None)
            if b:
                attention.append({"name": b["name"], "reason": s["status"], "business_id": b["id"]})

    return {"success": True, "data": {
        "total_businesses": len(businesses), "new_businesses_month": new_biz_month,
        "active_subscriptions": len(active_paid), "mrr": mrr, "arr": arr, "arpu": round(arpu, 2),
        "total_bookings": len(bookings), "bookings_month": bookings_month,
        "total_clients": customers_count, "churn_rate": round(churn, 1),
        "revenue_series": rev_series, "signup_series": signup_series, "booking_series": booking_series,
        "distribution": distribution, "churn_series": churn_series,
        "recent_activity": recent_activity, "attention": attention[:10],
    }}


# ---------- Businesses ----------
@router.get("/businesses")
async def list_businesses(admin: dict = Depends(require_super_admin), search: str = "", plan: str = "",
                          status: str = "", page: int = 1, page_size: int = 25):
    businesses = await db.businesses.find({}, {"_id": 0}).sort("created_at", -1).to_list(10000)
    out = []
    for b in businesses:
        owner = await db.users.find_one({"id": b["owner_id"]}, {"_id": 0, "password_hash": 0})
        sub = await db.subscriptions.find_one({"business_id": b["id"]}, {"_id": 0})
        bk_count = await db.bookings.count_documents({"business_id": b["id"]})
        revenue = 0
        async for p in db.payment_transactions.find({"business_id": b["id"], "payment_status": "paid"}, {"_id": 0}):
            revenue += p.get("amount", 0)
        row = {**b, "owner_name": owner["name"] if owner else "", "owner_email": owner["email"] if owner else "",
               "plan": sub.get("plan", "FREE") if sub else "FREE", "sub_status": sub.get("status", "NONE") if sub else "NONE",
               "total_bookings": bk_count, "revenue": revenue}
        out.append(row)
    if search:
        s = search.lower()
        out = [b for b in out if s in b["name"].lower() or s in (b["owner_email"] or "").lower() or s in (b.get("city") or "").lower()]
    if plan:
        out = [b for b in out if b["plan"] == plan]
    if status == "active":
        out = [b for b in out if b["is_active"]]
    elif status == "suspended":
        out = [b for b in out if not b["is_active"]]
    elif status == "trial":
        out = [b for b in out if b["sub_status"] == "TRIALING"]
    total = len(out)
    start = (page - 1) * page_size
    return {"success": True, "data": {"items": out[start:start + page_size], "total": total, "page": page}}


@router.get("/businesses/{bid}")
async def business_detail(bid: str, admin: dict = Depends(require_super_admin)):
    b = await db.businesses.find_one({"id": bid}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Not found")
    owner = await db.users.find_one({"id": b["owner_id"]}, {"_id": 0, "password_hash": 0})
    sub = await db.subscriptions.find_one({"business_id": bid}, {"_id": 0})
    services = await db.services.find({"business_id": bid}, {"_id": 0}).to_list(500)
    staff = await db.staff.find({"business_id": bid}, {"_id": 0}).to_list(500)
    bookings = await db.bookings.find({"business_id": bid}, {"_id": 0}).sort("start_time", -1).to_list(200)
    for bk in bookings:
        svc = next((s for s in services if s["id"] == bk.get("service_id")), None)
        cust = await db.customers.find_one({"id": bk.get("customer_id")}, {"_id": 0})
        bk["service_name"] = svc["name"] if svc else ""
        bk["customer_name"] = cust["name"] if cust else ""
    payments = await db.payment_transactions.find({"business_id": bid}, {"_id": 0}).sort("created_at", -1).to_list(100)
    client_count = await db.customers.count_documents({"business_id": bid})
    return {"success": True, "data": {"business": b, "owner": owner, "subscription": sub, "services": services,
            "staff": staff, "bookings": bookings, "payments": payments, "client_count": client_count}}


class BizUpdate(BaseModel):
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None
    admin_notes: Optional[str] = None
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    city: Optional[str] = None


@router.put("/businesses/{bid}")
async def update_business_admin(bid: str, payload: BizUpdate, admin: dict = Depends(require_super_admin)):
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(400, "Nothing to update")
    upd["updated_at"] = iso(now_utc())
    await db.businesses.update_one({"id": bid}, {"$set": upd})
    action = "BUSINESS_UPDATED"
    if "is_active" in upd:
        action = "BUSINESS_SUSPENDED" if not upd["is_active"] else "BUSINESS_REACTIVATED"
    await audit_log(admin["id"], action, "Business", bid, {"fields": list(upd.keys())})
    return {"success": True, "data": await db.businesses.find_one({"id": bid}, {"_id": 0})}


@router.delete("/businesses/{bid}")
async def delete_business(bid: str, admin: dict = Depends(require_super_admin)):
    await db.businesses.update_one({"id": bid}, {"$set": {"is_active": False, "deleted": True, "updated_at": iso(now_utc())}})
    await audit_log(admin["id"], "BUSINESS_DELETED", "Business", bid, {})
    return {"success": True}


class PlanOverride(BaseModel):
    plan: str


@router.put("/businesses/{bid}/plan")
async def override_plan(bid: str, payload: PlanOverride, admin: dict = Depends(require_super_admin)):
    sub = await db.subscriptions.find_one({"business_id": bid}, {"_id": 0})
    old = sub.get("plan") if sub else None
    if sub:
        await db.subscriptions.update_one({"business_id": bid}, {"$set": {"plan": payload.plan, "status": "ACTIVE", "updated_at": iso(now_utc())}})
    else:
        b = await db.businesses.find_one({"id": bid}, {"_id": 0})
        await db.subscriptions.insert_one({"id": new_id("sub_"), "user_id": b["owner_id"], "business_id": bid,
                                           "plan": payload.plan, "status": "ACTIVE",
                                           "current_period_start": iso(now_utc()), "current_period_end": iso(now_utc()+timedelta(days=30)),
                                           "cancel_at_period_end": False, "created_at": iso(now_utc()), "updated_at": iso(now_utc())})
    await audit_log(admin["id"], "PLAN_CHANGED", "Subscription", bid, {"old": old, "new": payload.plan})
    return {"success": True}


class TrialExt(BaseModel):
    days: int


@router.put("/businesses/{bid}/trial")
async def extend_trial(bid: str, payload: TrialExt, admin: dict = Depends(require_super_admin)):
    sub = await db.subscriptions.find_one({"business_id": bid}, {"_id": 0})
    if not sub:
        raise HTTPException(404, "No subscription")
    end = datetime.fromisoformat(sub["current_period_end"]) if sub.get("current_period_end") else now_utc()
    new_end = end + timedelta(days=payload.days)
    await db.subscriptions.update_one({"business_id": bid}, {"$set": {"current_period_end": iso(new_end), "status": "TRIALING", "updated_at": iso(now_utc())}})
    await audit_log(admin["id"], "TRIAL_EXTENDED", "Subscription", bid, {"days": payload.days})
    return {"success": True}


@router.post("/businesses/{bid}/impersonate")
async def impersonate_business(bid: str, admin: dict = Depends(require_super_admin)):
    b = await db.businesses.find_one({"id": bid}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Not found")
    token = await create_session(b["owner_id"], impersonator_id=admin["id"])
    owner = await db.users.find_one({"id": b["owner_id"]}, {"_id": 0, "password_hash": 0})
    await audit_log(admin["id"], "IMPERSONATE_USER", "User", b["owner_id"], {"business": b["name"]})
    return {"success": True, "data": {"token": token, "user": owner, "business_name": b["name"]}}


class EmailReq(BaseModel):
    subject: str
    body: str


@router.post("/businesses/{bid}/email")
async def email_owner(bid: str, payload: EmailReq, admin: dict = Depends(require_super_admin)):
    b = await db.businesses.find_one({"id": bid}, {"_id": 0})
    owner = await db.users.find_one({"id": b["owner_id"]}, {"_id": 0})
    await send_email(owner["email"], payload.subject, f"<div>{payload.body}</div>")
    await audit_log(admin["id"], "EMAIL_SENT", "User", b["owner_id"], {"subject": payload.subject})
    return {"success": True}


# ---------- Users ----------
@router.get("/users")
async def list_users(admin: dict = Depends(require_super_admin), search: str = "", role: str = "", status: str = ""):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(10000)
    out = []
    for u in users:
        biz = await db.businesses.find_one({"id": u.get("business_id")}, {"_id": 0}) if u.get("business_id") else None
        sub = await db.subscriptions.find_one({"business_id": u.get("business_id")}, {"_id": 0}) if u.get("business_id") else None
        out.append({**u, "business_name": biz["name"] if biz else "", "plan": sub.get("plan", "FREE") if sub else "—"})
    if search:
        s = search.lower()
        out = [u for u in out if s in u["name"].lower() or s in u["email"].lower()]
    if role:
        out = [u for u in out if u["role"] == role]
    if status == "active":
        out = [u for u in out if u.get("is_active", True)]
    elif status == "disabled":
        out = [u for u in out if not u.get("is_active", True)]
    return {"success": True, "data": out}


@router.get("/users/{uid}")
async def user_detail(uid: str, admin: dict = Depends(require_super_admin)):
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    if not u:
        raise HTTPException(404, "Not found")
    biz = await db.businesses.find_one({"id": u.get("business_id")}, {"_id": 0}) if u.get("business_id") else None
    logins = await db.login_history.find({"user_id": uid}, {"_id": 0}).sort("at", -1).to_list(10)
    return {"success": True, "data": {"user": u, "business": biz, "logins": logins}}


class UserUpdate(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = None
    email_verified: Optional[bool] = None
    name: Optional[str] = None


@router.put("/users/{uid}")
async def update_user(uid: str, payload: UserUpdate, admin: dict = Depends(require_super_admin)):
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    upd["updated_at"] = iso(now_utc())
    await db.users.update_one({"id": uid}, {"$set": upd})
    await audit_log(admin["id"], "USER_UPDATED", "User", uid, {"fields": list(upd.keys())})
    return {"success": True}


@router.delete("/users/{uid}")
async def delete_user(uid: str, admin: dict = Depends(require_super_admin)):
    await db.users.update_one({"id": uid}, {"$set": {"is_active": False, "deleted": True}})
    await audit_log(admin["id"], "USER_DELETED", "User", uid, {})
    return {"success": True}


@router.post("/users/{uid}/reset-password")
async def admin_reset_password(uid: str, request: Request, admin: dict = Depends(require_super_admin)):
    u = await db.users.find_one({"id": uid}, {"_id": 0})
    token = new_id("rst_")
    await db.password_resets.insert_one({"token": token, "user_id": uid, "expires_at": iso(now_utc()+timedelta(hours=2))})
    origin = request.headers.get("origin", "")
    await email_reset(u["email"], u["name"], f"{origin}/reset-password?token={token}")
    return {"success": True}


@router.post("/users/{uid}/verify-email")
async def force_verify(uid: str, admin: dict = Depends(require_super_admin)):
    await db.users.update_one({"id": uid}, {"$set": {"email_verified": True}})
    return {"success": True}


@router.post("/users/{uid}/impersonate")
async def impersonate_user(uid: str, admin: dict = Depends(require_super_admin)):
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    if not u:
        raise HTTPException(404, "Not found")
    token = await create_session(uid, impersonator_id=admin["id"])
    biz = await db.businesses.find_one({"id": u.get("business_id")}, {"_id": 0}) if u.get("business_id") else None
    await audit_log(admin["id"], "IMPERSONATE_USER", "User", uid, {})
    return {"success": True, "data": {"token": token, "user": u, "business_name": biz["name"] if biz else u["name"]}}


# ---------- Subscriptions ----------
@router.get("/subscriptions")
async def list_subscriptions(admin: dict = Depends(require_super_admin)):
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(10000)
    out = []
    for s in subs:
        b = await db.businesses.find_one({"id": s.get("business_id")}, {"_id": 0})
        owner = await db.users.find_one({"id": s.get("user_id")}, {"_id": 0, "password_hash": 0})
        out.append({**s, "business_name": b["name"] if b else "", "owner_name": owner["name"] if owner else "",
                    "mrr": PLAN_PRICE.get(s.get("plan", "FREE"), 0)})
    return {"success": True, "data": out}


@router.get("/subscriptions/metrics")
async def sub_metrics(admin: dict = Depends(require_super_admin)):
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(10000)
    active_paid = [s for s in subs if s.get("status") == "ACTIVE" and s.get("plan") != "FREE"]
    mrr = sum(PLAN_PRICE.get(s.get("plan"), 0) for s in active_paid)
    total_rev = 0
    async for p in db.payment_transactions.find({"payment_status": "paid"}, {"_id": 0}):
        total_rev += p.get("amount", 0)
    trial = len([s for s in subs if s.get("status") == "TRIALING"])
    now = now_utc()
    months = [(now.replace(day=1) - timedelta(days=30 * i)).strftime("%Y-%m") for i in range(11, -1, -1)]
    by_plan = []
    for m in months:
        row = {"month": m}
        for plan in ("STARTER", "PROFESSIONAL", "ENTERPRISE"):
            row[plan] = sum(PLAN_PRICE[plan] for s in subs if s.get("plan") == plan and s.get("status") == "ACTIVE" and month_key(s.get("created_at", "")) <= m)
        by_plan.append(row)
    return {"success": True, "data": {"mrr": mrr, "arr": mrr * 12, "total_revenue": total_rev,
            "active": len(active_paid), "trial": trial, "by_plan": by_plan}}


# ---------- Bookings ----------
@router.get("/bookings")
async def all_bookings(admin: dict = Depends(require_super_admin), status: str = "", search: str = ""):
    q = {}
    if status:
        q["status"] = status
    bookings = await db.bookings.find(q, {"_id": 0}).sort("start_time", -1).to_list(2000)
    out = []
    for b in bookings:
        biz = await db.businesses.find_one({"id": b.get("business_id")}, {"_id": 0})
        svc = await db.services.find_one({"id": b.get("service_id")}, {"_id": 0})
        stf = await db.staff.find_one({"id": b.get("staff_id")}, {"_id": 0})
        cust = await db.customers.find_one({"id": b.get("customer_id")}, {"_id": 0})
        out.append({**b, "business_name": biz["name"] if biz else "", "service_name": svc["name"] if svc else "",
                    "staff_name": stf["name"] if stf else "", "customer_name": cust["name"] if cust else ""})
    if search:
        s = search.lower()
        out = [b for b in out if s in (b["customer_name"] or "").lower() or s in (b["business_name"] or "").lower()]
    return {"success": True, "data": out}


@router.get("/bookings/stats")
async def bookings_stats(admin: dict = Depends(require_super_admin)):
    bookings = await db.bookings.find({}, {"_id": 0}).to_list(50000)
    today = now_utc().date().isoformat()
    week = (now_utc() - timedelta(days=7)).date().isoformat()
    month = (now_utc() - timedelta(days=30)).date().isoformat()
    total = len(bookings) or 1
    completed = len([b for b in bookings if b.get("status") == "COMPLETED"])
    cancelled = len([b for b in bookings if b.get("status") == "CANCELLED"])
    noshow = len([b for b in bookings if b.get("status") == "NO_SHOW"])
    return {"success": True, "data": {
        "today": len([b for b in bookings if b.get("date") == today]),
        "week": len([b for b in bookings if b.get("date", "") >= week]),
        "month": len([b for b in bookings if b.get("date", "") >= month]),
        "completion_rate": round(completed / total * 100, 1),
        "cancellation_rate": round(cancelled / total * 100, 1),
        "noshow_rate": round(noshow / total * 100, 1)}}


# ---------- Audit Log ----------
@router.get("/audit-log")
async def audit_logs(admin: dict = Depends(require_super_admin), action: str = "", search: str = "", limit: int = 200):
    q = {}
    if action:
        q["action"] = action
    logs = await db.audit_logs.find(q, {"_id": 0}).sort("created_at", -1).to_list(limit)
    for l in logs:
        if l.get("user_id"):
            u = await db.users.find_one({"id": l["user_id"]}, {"_id": 0})
            l["user_email"] = u["email"] if u else "—"
        else:
            l["user_email"] = "System"
    if search:
        s = search.lower()
        logs = [l for l in logs if s in (l.get("user_email") or "").lower() or s in (l.get("target_id") or "").lower()]
    return {"success": True, "data": logs}


@router.get("/audit-log/export")
async def export_audit(admin: dict = Depends(require_super_admin)):
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(5000)
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["Timestamp", "Action", "Target Type", "Target ID", "User ID"])
    for l in logs:
        w.writerow([l.get("created_at"), l.get("action"), l.get("target_type"), l.get("target_id"), l.get("user_id")])
    out.seek(0)
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=audit-log.csv"})


# ---------- Emails ----------
class BroadcastReq(BaseModel):
    audience: str  # all | plan:STARTER | etc
    subject: str
    body: str


@router.post("/emails/broadcast")
async def broadcast(payload: BroadcastReq, admin: dict = Depends(require_super_admin)):
    users = await db.users.find({"role": {"$ne": "SUPER_ADMIN"}, "is_active": True}, {"_id": 0}).to_list(10000)
    recipients = []
    for u in users:
        if payload.audience.startswith("plan:"):
            plan = payload.audience.split(":")[1]
            sub = await db.subscriptions.find_one({"business_id": u.get("business_id")}, {"_id": 0})
            if not sub or sub.get("plan") != plan:
                continue
        recipients.append(u["email"])
    for email in recipients:
        await send_email(email, payload.subject, f"<div>{payload.body}</div>")
    await db.broadcast_emails.insert_one({"id": new_id("brd_"), "subject": payload.subject, "body": payload.body,
                                          "audience": payload.audience, "recipients_count": len(recipients),
                                          "sent_at": iso(now_utc())})
    await audit_log(admin["id"], "BROADCAST_EMAIL_SENT", "Email", "", {"count": len(recipients), "subject": payload.subject})
    return {"success": True, "data": {"recipients": len(recipients)}}


@router.get("/emails/history")
async def email_history(admin: dict = Depends(require_super_admin)):
    items = await db.broadcast_emails.find({}, {"_id": 0}).sort("sent_at", -1).to_list(200)
    return {"success": True, "data": items}


@router.get("/emails/templates")
async def email_templates(admin: dict = Depends(require_super_admin)):
    templates = [
        {"id": "welcome", "name": "Welcome Email", "subject": "Welcome to Diamond Booking"},
        {"id": "booking_confirmation", "name": "Booking Confirmation", "subject": "Booking confirmed"},
        {"id": "booking_reminder", "name": "Booking Reminder (24h)", "subject": "Reminder: upcoming appointment"},
        {"id": "cancellation", "name": "Cancellation", "subject": "Booking cancelled"},
        {"id": "password_reset", "name": "Password Reset", "subject": "Reset your password"},
    ]
    return {"success": True, "data": templates}


# ---------- Settings ----------
@router.get("/settings")
async def get_settings(admin: dict = Depends(require_super_admin)):
    s = await db.platform_settings.find_one({"id": "1"}, {"_id": 0})
    return {"success": True, "data": s}


class SettingsUpdate(BaseModel):
    platform_name: Optional[str] = None
    support_email: Optional[str] = None
    default_trial_days: Optional[int] = None
    terms_url: Optional[str] = None
    privacy_url: Optional[str] = None
    maintenance_mode: Optional[bool] = None
    notify_new_signup: Optional[bool] = None
    notify_payment_failure: Optional[bool] = None
    notify_subscription_upgrade: Optional[bool] = None


@router.put("/settings")
async def update_settings(payload: SettingsUpdate, admin: dict = Depends(require_super_admin)):
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    upd["updated_at"] = iso(now_utc())
    await db.platform_settings.update_one({"id": "1"}, {"$set": upd}, upsert=True)
    await audit_log(admin["id"], "SETTINGS_CHANGED", "Settings", "1", {"fields": list(upd.keys())})
    return {"success": True, "data": await db.platform_settings.find_one({"id": "1"}, {"_id": 0})}


@router.post("/settings/maintenance")
async def toggle_maintenance(payload: dict, admin: dict = Depends(require_super_admin)):
    on = bool(payload.get("enabled"))
    await db.platform_settings.update_one({"id": "1"}, {"$set": {"maintenance_mode": on, "updated_at": iso(now_utc())}}, upsert=True)
    await audit_log(admin["id"], "SETTINGS_CHANGED", "Settings", "1", {"maintenance_mode": on})
    return {"success": True}


@router.get("/settings/plans")
async def get_plans(admin: dict = Depends(require_super_admin)):
    plans = await db.subscription_plans.find({}, {"_id": 0}).sort("price", 1).to_list(50)
    return {"success": True, "data": plans}


class PlanUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    stripe_price_id: Optional[str] = None
    max_staff: Optional[int] = None
    max_services: Optional[int] = None
    max_bookings_per_month: Optional[int] = None
    features: Optional[list] = None
    is_active: Optional[bool] = None


@router.put("/settings/plans/{pid}")
async def update_plan(pid: str, payload: PlanUpdate, admin: dict = Depends(require_super_admin)):
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    await db.subscription_plans.update_one({"id": pid}, {"$set": upd})
    await audit_log(admin["id"], "PLAN_DEFINITION_UPDATED", "SubscriptionPlan", pid, {"fields": list(upd.keys())})
    return {"success": True}


# ---------- System Health ----------
@router.get("/system/health")
async def system_health(admin: dict = Depends(require_super_admin)):
    import os
    db_ok = True
    try:
        await db.command("ping")
    except Exception:
        db_ok = False
    stripe_ok = bool(os.environ.get("STRIPE_API_KEY"))
    email_ok = bool(os.environ.get("RESEND_API_KEY"))
    return {"success": True, "data": {
        "database": db_ok, "stripe": stripe_ok, "email": email_ok,
        "version": "1.0.0", "deployed_at": iso(now_utc())}}


@router.get("/system/stats")
async def system_stats(admin: dict = Depends(require_super_admin)):
    return {"success": True, "data": {
        "users": await db.users.count_documents({}),
        "businesses": await db.businesses.count_documents({}),
        "bookings": await db.bookings.count_documents({}),
        "customers": await db.customers.count_documents({}),
        "services": await db.services.count_documents({}),
        "staff": await db.staff.count_documents({}),
        "audit_logs": await db.audit_logs.count_documents({})}}
