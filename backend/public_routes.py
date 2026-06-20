import os
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
from deps import db, new_id, now_utc, iso, audit_log, get_plan_for_business, PLAN_LIMITS
from emails import email_booking_confirmation, email_owner_new_booking

router = APIRouter(prefix="/api/public")
STRIPE_KEY = os.environ.get("STRIPE_API_KEY")

BUSY_STATUSES = ("CONFIRMED", "PENDING", "COMPLETED", "PENDING_PAYMENT")


async def get_active_business(slug: str) -> dict:
    biz = await db.businesses.find_one({"slug": slug, "is_active": True}, {"_id": 0, "admin_notes": 0})
    if not biz:
        raise HTTPException(404, "Business not found")
    settings = await db.platform_settings.find_one({"id": "1"}, {"_id": 0})
    if settings and settings.get("maintenance_mode"):
        raise HTTPException(503, "Diamond Booking is temporarily unavailable. Please try again shortly.")
    return biz


def compute_pricing(service: dict, business: dict, hours=None, quantity=None, addon_ids=None):
    addon_ids = addon_ids or []
    ptype = service.get("pricing_type", "flat")
    if ptype == "hourly":
        rate = float(service.get("hourly_rate", 0) or 0)
        min_h = float(service.get("min_hours", 1) or 1)
        h = max(float(hours if hours is not None else min_h), min_h)
        base = rate * h
        duration_min = int(round(h * 60))
        hours_used = h
    else:
        base = float(service.get("price", 0) or 0)
        duration_min = int(service.get("duration", 30) or 30)
        hours_used = None
    qty_total = 0.0
    qty_used = None
    if service.get("quantity_enabled"):
        qmin = int(service.get("quantity_min", 1) or 1)
        q = int(quantity if quantity is not None else qmin)
        q = max(q, qmin)
        qty_used = q
        qty_total = q * float(service.get("quantity_unit_price", 0) or 0)
    addon_total = 0.0
    addon_dur = 0
    selected = []
    for a in service.get("addons", []) or []:
        if a.get("id") in addon_ids:
            addon_total += float(a.get("price", 0) or 0)
            addon_dur += int(a.get("duration", 0) or 0)
            selected.append({"id": a["id"], "name": a["name"], "price": a.get("price", 0)})
    subtotal = round(base + qty_total + addon_total, 2)
    tax_rate = float(business.get("tax_rate", 0) or 0)
    tax = round(subtotal * tax_rate / 100, 2)
    total = round(subtotal + tax, 2)
    return {
        "base": round(base, 2), "qty_total": round(qty_total, 2), "addon_total": round(addon_total, 2),
        "subtotal": subtotal, "tax_rate": tax_rate, "tax": tax, "total": total,
        "duration_min": duration_min + addon_dur, "hours_used": hours_used, "quantity_used": qty_used,
        "selected_addons": selected,
    }


@router.get("/business/{slug}")
async def public_business(slug: str):
    biz = await get_active_business(slug)
    plan = await get_plan_for_business(biz["id"])
    biz["show_branding"] = plan == "FREE"
    return {"success": True, "data": biz}


@router.get("/services/{slug}")
async def public_services(slug: str):
    biz = await get_active_business(slug)
    items = await db.services.find({"business_id": biz["id"], "is_active": True}, {"_id": 0}).sort("sort_order", 1).to_list(200)
    for s in items:
        staff = await db.staff.find({"business_id": biz["id"], "is_active": True, "service_ids": s["id"]}, {"_id": 0}).to_list(100)
        s["staff"] = [{"id": st["id"], "name": st["name"], "avatar_url": st.get("avatar_url")} for st in staff]
        s.setdefault("pricing_type", "flat")
        s.setdefault("addons", [])
    return {"success": True, "data": items, "tax_rate": biz.get("tax_rate", 0), "tax_label": biz.get("tax_label", "Tax")}


def _hhmm_to_min(t: str) -> int:
    h, m = t.split(":")
    return int(h) * 60 + int(m)


async def _slots_for_staff(biz, staff, date_str, duration, existing):
    day = datetime.fromisoformat(date_str).weekday()
    dow = (day + 1) % 7
    hours = None
    if staff.get("availability"):
        hours = next((h for h in staff["availability"] if h["day_of_week"] == dow), None)
    if not hours:
        hours = next((h for h in biz.get("business_hours", []) if h["day_of_week"] == dow), None)
    if not hours or hours.get("is_closed"):
        return []
    open_min = _hhmm_to_min(hours["open_time"])
    close_min = _hhmm_to_min(hours["close_time"])
    busy = []
    for b in existing:
        if b.get("staff_id") == staff["id"] and b.get("status") in BUSY_STATUSES:
            st = datetime.fromisoformat(b["start_time"]); en = datetime.fromisoformat(b["end_time"])
            busy.append((st.hour * 60 + st.minute, en.hour * 60 + en.minute))
    slots = []
    min_notice = biz.get("min_notice_hours", 2)
    now = now_utc()
    cur = open_min
    while cur + duration <= close_min:
        slot_dt = datetime.fromisoformat(date_str).replace(hour=cur // 60, minute=cur % 60, tzinfo=timezone.utc)
        overlap = any(cur < be and (cur + duration) > bs for bs, be in busy)
        if not overlap and slot_dt > now + timedelta(hours=min_notice):
            slots.append(f"{cur//60:02d}:{cur%60:02d}")
        cur += 15
    return slots


async def _active_bookings(business_id, date):
    items = await db.bookings.find({"business_id": business_id, "date": date}, {"_id": 0}).to_list(2000)
    out = []
    cutoff = now_utc() - timedelta(minutes=20)
    for b in items:
        if b.get("status") == "PENDING_PAYMENT":
            try:
                if datetime.fromisoformat(b["created_at"]) < cutoff:
                    continue
            except Exception:
                pass
        out.append(b)
    return out


@router.get("/availability/{slug}")
async def availability(slug: str, date: str, service_id: str, staff_id: str = "", duration: int = 0):
    biz = await get_active_business(slug)
    svc = await db.services.find_one({"id": service_id, "business_id": biz["id"]}, {"_id": 0})
    if not svc:
        raise HTTPException(404, "Service not found")
    eff_duration = int(duration) if duration and int(duration) > 0 else int(svc.get("duration", 30))
    adv = biz.get("advance_booking_days", 30)
    target = datetime.fromisoformat(date).date()
    if target > (now_utc().date() + timedelta(days=adv)) or target < now_utc().date():
        return {"success": True, "data": {"slots": []}}
    existing = await _active_bookings(biz["id"], date)
    if staff_id:
        staff_list = await db.staff.find({"id": staff_id, "business_id": biz["id"], "is_active": True}, {"_id": 0}).to_list(1)
    else:
        staff_list = await db.staff.find({"business_id": biz["id"], "is_active": True, "service_ids": service_id}, {"_id": 0}).to_list(100)
    slot_map = {}
    for st in staff_list:
        for s in await _slots_for_staff(biz, st, date, eff_duration, existing):
            slot_map.setdefault(s, st["id"])
    slots = [{"time": t, "staff_id": slot_map[t]} for t in sorted(slot_map.keys())]
    return {"success": True, "data": {"slots": slots}}


class PublicBookReq(BaseModel):
    service_id: str
    staff_id: Optional[str] = None
    date: str
    time: str
    hours: Optional[float] = None
    quantity: Optional[int] = None
    addon_ids: Optional[list] = []
    name: str
    email: str
    phone: str = ""
    notes: str = ""
    origin_url: str


@router.post("/book/{slug}")
async def public_book(slug: str, req: PublicBookReq, request: Request):
    biz = await get_active_business(slug)
    svc = await db.services.find_one({"id": req.service_id, "business_id": biz["id"]}, {"_id": 0})
    if not svc:
        raise HTTPException(404, "Service not found")
    plan = await get_plan_for_business(biz["id"])
    month_ago = (now_utc() - timedelta(days=30)).date().isoformat()
    month_count = await db.bookings.count_documents({"business_id": biz["id"], "date": {"$gte": month_ago}, "status": {"$ne": "PENDING_PAYMENT"}})
    if month_count >= PLAN_LIMITS[plan]["max_bookings"]:
        raise HTTPException(403, "This business has reached its booking limit for this period.")

    pricing = compute_pricing(svc, biz, req.hours, req.quantity, req.addon_ids)
    duration = pricing["duration_min"]

    staff_id = req.staff_id
    if not staff_id:
        avail = await availability(slug, req.date, req.service_id, "", duration)
        match = next((s for s in avail["data"]["slots"] if s["time"] == req.time), None)
        if not match:
            raise HTTPException(409, "That time slot is no longer available")
        staff_id = match["staff_id"]
    hh, mm = req.time.split(":")
    start = datetime.fromisoformat(req.date).replace(hour=int(hh), minute=int(mm), tzinfo=timezone.utc)
    end = start + timedelta(minutes=duration)
    existing = await _active_bookings(biz["id"], req.date)
    for b in existing:
        if b.get("staff_id") == staff_id and b.get("status") in BUSY_STATUSES:
            bs = datetime.fromisoformat(b["start_time"]); be = datetime.fromisoformat(b["end_time"])
            if start < be and end > bs:
                raise HTTPException(409, "That time slot was just taken. Please pick another.")

    existing_cust = await db.customers.find_one({"business_id": biz["id"], "email": req.email.lower()})
    if existing_cust:
        cid = existing_cust["id"]
    else:
        cid = new_id("cus_")
        await db.customers.insert_one({"id": cid, "business_id": biz["id"], "name": req.name, "email": req.email.lower(),
                                       "phone": req.phone, "notes": "", "created_at": iso(now_utc())})

    booking = {
        "id": new_id("bk_"), "business_id": biz["id"], "service_id": req.service_id, "staff_id": staff_id,
        "customer_id": cid, "date": req.date, "start_time": iso(start), "end_time": iso(end),
        "notes": req.notes, "total_price": pricing["total"], "pricing": pricing,
        "hours": req.hours, "quantity": req.quantity, "addon_ids": req.addon_ids or [],
        "created_at": iso(now_utc()), "updated_at": iso(now_utc()),
    }

    # Free booking -> confirm immediately
    if pricing["total"] <= 0:
        booking["status"] = "CONFIRMED" if biz.get("auto_confirm", True) else "PENDING"
        await db.bookings.insert_one(booking)
        await _notify(biz, svc, booking, req, staff_id, start)
        return {"success": True, "data": {"requires_payment": False, "booking": _clean(booking)}}

    booking["status"] = "PENDING_PAYMENT"
    await db.bookings.insert_one(booking)

    host_url = str(request.base_url)
    checkout = StripeCheckout(api_key=STRIPE_KEY, webhook_url=f"{host_url}api/webhook/stripe")
    success_url = f"{req.origin_url}/book/{slug}?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{req.origin_url}/book/{slug}"
    session = await checkout.create_checkout_session(CheckoutSessionRequest(
        amount=float(pricing["total"]), currency=(biz.get("currency", "usd") or "usd").lower(),
        success_url=success_url, cancel_url=cancel_url,
        metadata={"booking_id": booking["id"], "business_id": biz["id"], "type": "public_booking"}))
    await db.payment_transactions.insert_one({
        "id": new_id("pay_"), "session_id": session.session_id, "booking_id": booking["id"],
        "business_id": biz["id"], "amount": pricing["total"], "currency": biz.get("currency", "usd"),
        "type": "public_booking", "status": "initiated", "payment_status": "pending",
        "created_at": iso(now_utc()), "updated_at": iso(now_utc())})
    return {"success": True, "data": {"requires_payment": True, "url": session.url, "session_id": session.session_id}}


def _clean(b):
    return {k: v for k, v in b.items() if k != "_id"}


async def _notify(biz, svc, booking, req, staff_id, start):
    stf = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    when = start.strftime("%A, %B %d, %Y at %I:%M %p UTC")
    await email_booking_confirmation(req.email, req.name, biz["name"], svc["name"], when, stf["name"] if stf else "")
    if biz.get("email"):
        await email_owner_new_booking(biz["email"], biz["name"], req.name, svc["name"], when)
    await audit_log(None, "PUBLIC_BOOKING_CREATED", "Booking", booking["id"], {"business": biz["name"]})


@router.get("/booking-status/{session_id}")
async def booking_status(session_id: str, request: Request):
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(404, "Not found")
    booking = await db.bookings.find_one({"id": txn["booking_id"]}, {"_id": 0})
    host_url = str(request.base_url)
    checkout = StripeCheckout(api_key=STRIPE_KEY, webhook_url=f"{host_url}api/webhook/stripe")
    status = await checkout.get_checkout_status(session_id)
    paid = status.payment_status == "paid"
    if paid and txn["payment_status"] != "paid":
        await db.payment_transactions.update_one({"session_id": session_id}, {"$set": {"payment_status": "paid", "status": status.status, "updated_at": iso(now_utc())}})
        biz = await db.businesses.find_one({"id": txn["business_id"]}, {"_id": 0})
        new_status = "CONFIRMED" if biz.get("auto_confirm", True) else "PENDING"
        await db.bookings.update_one({"id": txn["booking_id"]}, {"$set": {"status": new_status, "updated_at": iso(now_utc())}})
        booking = await db.bookings.find_one({"id": txn["booking_id"]}, {"_id": 0})
        svc = await db.services.find_one({"id": booking["service_id"]}, {"_id": 0})
        cust = await db.customers.find_one({"id": booking["customer_id"]}, {"_id": 0})
        stf = await db.staff.find_one({"id": booking["staff_id"]}, {"_id": 0})
        when = datetime.fromisoformat(booking["start_time"]).strftime("%A, %B %d, %Y at %I:%M %p UTC")
        await email_booking_confirmation(cust["email"], cust["name"], biz["name"], svc["name"], when, stf["name"] if stf else "")
        if biz.get("email"):
            await email_owner_new_booking(biz["email"], biz["name"], cust["name"], svc["name"], when)
        await audit_log(None, "PUBLIC_BOOKING_PAID", "Booking", booking["id"], {"amount": txn["amount"]})
    svc = await db.services.find_one({"id": booking["service_id"]}, {"_id": 0}) if booking else None
    stf = await db.staff.find_one({"id": booking["staff_id"]}, {"_id": 0}) if booking else None
    biz = await db.businesses.find_one({"id": txn["business_id"]}, {"_id": 0})
    return {"success": True, "data": {
        "payment_status": status.payment_status, "status": status.status,
        "booking": _clean(booking) if booking else None,
        "service_name": svc["name"] if svc else "", "staff_name": stf["name"] if stf else "",
        "business_name": biz["name"] if biz else ""}}
