from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from deps import db, new_id, now_utc, iso, audit_log, get_plan_for_business, PLAN_LIMITS
from emails import email_booking_confirmation, email_owner_new_booking

router = APIRouter(prefix="/api/public")


async def get_active_business(slug: str) -> dict:
    biz = await db.businesses.find_one({"slug": slug, "is_active": True}, {"_id": 0, "admin_notes": 0})
    if not biz:
        raise HTTPException(404, "Business not found")
    settings = await db.platform_settings.find_one({"id": "1"}, {"_id": 0})
    if settings and settings.get("maintenance_mode"):
        raise HTTPException(503, "Diamond Booking is temporarily unavailable. Please try again shortly.")
    return biz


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
        staff = await db.staff.find({"business_id": biz["id"], "is_active": True, "service_ids": s["id"]}, {"_id": 0, "password_hash": 0}).to_list(100)
        s["staff"] = [{"id": st["id"], "name": st["name"], "avatar_url": st.get("avatar_url")} for st in staff]
    return {"success": True, "data": items}


def _hhmm_to_min(t: str) -> int:
    h, m = t.split(":")
    return int(h) * 60 + int(m)


async def _slots_for_staff(biz: dict, staff: dict, date_str: str, duration: int, existing: list):
    day = datetime.fromisoformat(date_str).weekday()  # Mon=0
    # our stored day_of_week: 0=Sunday..6=Saturday (per spec). Map python weekday (Mon=0..Sun=6)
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
        if b.get("staff_id") == staff["id"] and b.get("status") in ("CONFIRMED", "PENDING", "COMPLETED"):
            st = datetime.fromisoformat(b["start_time"])
            en = datetime.fromisoformat(b["end_time"])
            busy.append((st.hour * 60 + st.minute, en.hour * 60 + en.minute))
    slots = []
    min_notice = biz.get("min_notice_hours", 2)
    now = now_utc()
    cur = open_min
    while cur + duration <= close_min:
        slot_dt = datetime.fromisoformat(date_str).replace(hour=cur // 60, minute=cur % 60, tzinfo=timezone.utc)
        overlap = any(cur < be and (cur + duration) > bs for bs, be in busy)
        future_ok = slot_dt > now + timedelta(hours=min_notice)
        if not overlap and future_ok:
            slots.append(f"{cur//60:02d}:{cur%60:02d}")
        cur += 15
    return slots


@router.get("/availability/{slug}")
async def availability(slug: str, date: str, service_id: str, staff_id: str = ""):
    biz = await get_active_business(slug)
    svc = await db.services.find_one({"id": service_id, "business_id": biz["id"]}, {"_id": 0})
    if not svc:
        raise HTTPException(404, "Service not found")
    adv = biz.get("advance_booking_days", 30)
    target = datetime.fromisoformat(date).date()
    if target > (now_utc().date() + timedelta(days=adv)):
        return {"success": True, "data": {"slots": []}}
    if target < now_utc().date():
        return {"success": True, "data": {"slots": []}}
    existing = await db.bookings.find({"business_id": biz["id"], "date": date}, {"_id": 0}).to_list(2000)
    if staff_id:
        staff_list = await db.staff.find({"id": staff_id, "business_id": biz["id"], "is_active": True}, {"_id": 0}).to_list(1)
    else:
        staff_list = await db.staff.find({"business_id": biz["id"], "is_active": True, "service_ids": service_id}, {"_id": 0}).to_list(100)
    slot_map = {}
    for st in staff_list:
        for s in await _slots_for_staff(biz, st, date, svc["duration"], existing):
            slot_map.setdefault(s, st["id"])
    slots = [{"time": t, "staff_id": slot_map[t]} for t in sorted(slot_map.keys())]
    return {"success": True, "data": {"slots": slots}}


class PublicBookReq(BaseModel):
    service_id: str
    staff_id: Optional[str] = None
    date: str
    time: str  # HH:MM
    name: str
    email: str
    phone: str = ""
    notes: str = ""


@router.post("/book/{slug}")
async def public_book(slug: str, req: PublicBookReq):
    biz = await get_active_business(slug)
    svc = await db.services.find_one({"id": req.service_id, "business_id": biz["id"]}, {"_id": 0})
    if not svc:
        raise HTTPException(404, "Service not found")
    # plan booking limit
    plan = await get_plan_for_business(biz["id"])
    month_ago = (now_utc() - timedelta(days=30)).date().isoformat()
    month_count = await db.bookings.count_documents({"business_id": biz["id"], "date": {"$gte": month_ago}})
    if month_count >= PLAN_LIMITS[plan]["max_bookings"]:
        raise HTTPException(403, "This business has reached its booking limit for this period.")
    staff_id = req.staff_id
    if not staff_id:
        avail = await availability(slug, req.date, req.service_id, "")
        match = next((s for s in avail["data"]["slots"] if s["time"] == req.time), None)
        if not match:
            raise HTTPException(409, "That time slot is no longer available")
        staff_id = match["staff_id"]
    hh, mm = req.time.split(":")
    start = datetime.fromisoformat(req.date).replace(hour=int(hh), minute=int(mm), tzinfo=timezone.utc)
    end = start + timedelta(minutes=svc["duration"])
    # double-check no conflict
    conflict = await db.bookings.find_one({"business_id": biz["id"], "staff_id": staff_id, "date": req.date,
                                           "status": {"$in": ["CONFIRMED", "PENDING", "COMPLETED"]},
                                           "start_time": iso(start)})
    if conflict:
        raise HTTPException(409, "That time slot was just booked. Please pick another.")
    existing = await db.customers.find_one({"business_id": biz["id"], "email": req.email.lower()})
    if existing:
        cid = existing["id"]
    else:
        cid = new_id("cus_")
        await db.customers.insert_one({"id": cid, "business_id": biz["id"], "name": req.name, "email": req.email.lower(),
                                       "phone": req.phone, "notes": "", "created_at": iso(now_utc())})
    status = "CONFIRMED" if biz.get("auto_confirm", True) else "PENDING"
    doc = {"id": new_id("bk_"), "business_id": biz["id"], "service_id": req.service_id, "staff_id": staff_id,
           "customer_id": cid, "date": req.date, "start_time": iso(start), "end_time": iso(end),
           "status": status, "notes": req.notes, "total_price": svc["price"],
           "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.bookings.insert_one(doc)
    stf = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    when = start.strftime("%A, %B %d, %Y at %I:%M %p UTC")
    await email_booking_confirmation(req.email, req.name, biz["name"], svc["name"], when, stf["name"] if stf else "")
    if biz.get("email"):
        await email_owner_new_booking(biz["email"], biz["name"], req.name, svc["name"], when)
    await audit_log(None, "PUBLIC_BOOKING_CREATED", "Booking", doc["id"], {"business": biz["name"]})
    return {"success": True, "data": {"id": doc["id"], "status": status, "service_name": svc["name"],
            "staff_name": stf["name"] if stf else "", "start_time": iso(start), "end_time": iso(end),
            "business_name": biz["name"], "price": svc["price"], "duration": svc["duration"]}}
