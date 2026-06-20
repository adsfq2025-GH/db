import io
import csv
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
from deps import (db, new_id, now_utc, iso, get_current_user, audit_log,
                  get_user_business, get_plan_for_business, PLAN_LIMITS)
from emails import email_cancellation, email_booking_confirmation

router = APIRouter(prefix="/api")


async def biz_or_403(user: dict) -> dict:
    biz = await get_user_business(user)
    if not biz:
        raise HTTPException(404, "No business found. Complete onboarding first.")
    return biz


# ---------- Business ----------
@router.get("/business")
async def get_business(user: dict = Depends(get_current_user)):
    biz = await get_user_business(user)
    return {"success": True, "data": biz}


class BusinessUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    country: Optional[str] = None
    timezone: Optional[str] = None
    currency: Optional[str] = None
    logo_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    primary_color: Optional[str] = None
    welcome_message: Optional[str] = None
    advance_booking_days: Optional[int] = None
    min_notice_hours: Optional[int] = None
    cancellation_policy: Optional[str] = None
    auto_confirm: Optional[bool] = None
    business_hours: Optional[list] = None
    tax_rate: Optional[float] = None
    tax_label: Optional[str] = None


@router.put("/business")
async def update_business(payload: BusinessUpdate, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "slug" in upd:
        clash = await db.businesses.find_one({"slug": upd["slug"], "id": {"$ne": biz["id"]}})
        if clash:
            raise HTTPException(400, "That booking URL is already taken")
    upd["updated_at"] = iso(now_utc())
    await db.businesses.update_one({"id": biz["id"]}, {"$set": upd})
    await audit_log(user["id"], "BUSINESS_UPDATED", "Business", biz["id"], {"fields": list(upd.keys())})
    return {"success": True, "data": await db.businesses.find_one({"id": biz["id"]}, {"_id": 0})}


@router.get("/business/stats")
async def business_stats(user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    bid = biz["id"]
    today = now_utc().date().isoformat()
    week_ago = (now_utc() - timedelta(days=7)).date().isoformat()
    month_ago = (now_utc() - timedelta(days=30)).date().isoformat()
    all_bk = await db.bookings.find({"business_id": bid, "status": {"$ne": "PENDING_PAYMENT"}}, {"_id": 0}).to_list(5000)
    def cnt(since): return len([b for b in all_bk if b.get("date", "") >= since])
    rev = sum(b.get("total_price", 0) for b in all_bk if b.get("date", "") >= month_ago and b.get("status") in ("CONFIRMED", "COMPLETED"))
    todays = sorted([b for b in all_bk if b.get("date") == today], key=lambda x: x.get("start_time", ""))
    upcoming = sorted([b for b in all_bk if b.get("start_time", "") >= iso(now_utc()) and b.get("status") in ("CONFIRMED", "PENDING")], key=lambda x: x.get("start_time", ""))[:5]
    # enrich
    async def enrich(items):
        out = []
        for b in items:
            svc = await db.services.find_one({"id": b.get("service_id")}, {"_id": 0})
            stf = await db.staff.find_one({"id": b.get("staff_id")}, {"_id": 0})
            cust = await db.customers.find_one({"id": b.get("customer_id")}, {"_id": 0})
            out.append({**b, "service_name": svc["name"] if svc else "", "staff_name": stf["name"] if stf else "",
                        "customer_name": cust["name"] if cust else "", "service_color": svc.get("color") if svc else "#d4a843"})
        return out
    clients = await db.customers.count_documents({"business_id": bid})
    staff_count = await db.staff.count_documents({"business_id": bid, "is_active": True})
    svc_count = await db.services.count_documents({"business_id": bid, "is_active": True})
    plan = await get_plan_for_business(bid)
    return {"success": True, "data": {
        "today": cnt(today), "week": cnt(week_ago), "month": cnt(month_ago),
        "revenue_month": rev, "total_bookings": len(all_bk), "total_clients": clients,
        "todays_appointments": await enrich(todays), "upcoming": await enrich(upcoming),
        "plan": plan, "limits": PLAN_LIMITS.get(plan, {}),
        "usage": {"staff": staff_count, "services": svc_count, "bookings_month": cnt(month_ago)},
    }}


# ---------- Services ----------
class ServiceReq(BaseModel):
    name: str
    description: str = ""
    duration: int = 30
    price: float = 0
    color: str = "#d4a843"
    staff_ids: list = []
    is_active: bool = True
    pricing_type: str = "flat"  # flat | hourly
    hourly_rate: float = 0
    min_hours: float = 1
    quantity_enabled: bool = False
    quantity_label: str = "Quantity"
    quantity_unit_price: float = 0
    quantity_min: int = 1
    quantity_max: int = 20
    addons: list = []  # [{id, name, price, duration}]


@router.get("/services")
async def list_services(user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    items = await db.services.find({"business_id": biz["id"]}, {"_id": 0}).sort("sort_order", 1).to_list(500)
    for s in items:
        s["staff_ids"] = [st["id"] for st in await db.staff.find({"business_id": biz["id"], "service_ids": s["id"]}, {"_id": 0, "id": 1}).to_list(200)]
    return {"success": True, "data": items}


@router.post("/services")
async def create_service(req: ServiceReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    plan = await get_plan_for_business(biz["id"])
    count = await db.services.count_documents({"business_id": biz["id"], "is_active": True})
    if count >= PLAN_LIMITS[plan]["max_services"]:
        raise HTTPException(403, f"Your {plan} plan allows up to {PLAN_LIMITS[plan]['max_services']} services. Upgrade to add more.")
    sid = new_id("svc_")
    last = await db.services.find({"business_id": biz["id"]}, {"_id": 0, "sort_order": 1}).sort("sort_order", -1).to_list(1)
    addons = [{"id": a.get("id") or new_id("add_"), "name": a.get("name", ""), "price": float(a.get("price", 0) or 0), "duration": int(a.get("duration", 0) or 0)} for a in (req.addons or []) if a.get("name")]
    doc = {"id": sid, "business_id": biz["id"], "name": req.name, "description": req.description,
           "duration": req.duration, "price": req.price, "currency": biz.get("currency", "USD"),
           "color": req.color, "is_active": req.is_active,
           "pricing_type": req.pricing_type, "hourly_rate": req.hourly_rate, "min_hours": req.min_hours,
           "quantity_enabled": req.quantity_enabled, "quantity_label": req.quantity_label,
           "quantity_unit_price": req.quantity_unit_price, "quantity_min": req.quantity_min, "quantity_max": req.quantity_max,
           "addons": addons, "sort_order": (last[0]["sort_order"] + 1) if last else 0, "created_at": iso(now_utc())}
    await db.services.insert_one(doc)
    doc.pop("_id", None)
    for st in req.staff_ids:
        await db.staff.update_one({"id": st, "business_id": biz["id"]}, {"$addToSet": {"service_ids": sid}})
    return {"success": True, "data": {**doc, "staff_ids": req.staff_ids}}


@router.put("/services/{sid}")
async def update_service(sid: str, req: ServiceReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    svc = await db.services.find_one({"id": sid, "business_id": biz["id"]})
    if not svc:
        raise HTTPException(404, "Service not found")
    addons = [{"id": a.get("id") or new_id("add_"), "name": a.get("name", ""), "price": float(a.get("price", 0) or 0), "duration": int(a.get("duration", 0) or 0)} for a in (req.addons or []) if a.get("name")]
    await db.services.update_one({"id": sid}, {"$set": {
        "name": req.name, "description": req.description, "duration": req.duration,
        "price": req.price, "color": req.color, "is_active": req.is_active,
        "pricing_type": req.pricing_type, "hourly_rate": req.hourly_rate, "min_hours": req.min_hours,
        "quantity_enabled": req.quantity_enabled, "quantity_label": req.quantity_label,
        "quantity_unit_price": req.quantity_unit_price, "quantity_min": req.quantity_min, "quantity_max": req.quantity_max,
        "addons": addons}})
    # update staff assignments
    await db.staff.update_many({"business_id": biz["id"]}, {"$pull": {"service_ids": sid}})
    for st in req.staff_ids:
        await db.staff.update_one({"id": st, "business_id": biz["id"]}, {"$addToSet": {"service_ids": sid}})
    return {"success": True, "data": await db.services.find_one({"id": sid}, {"_id": 0})}


@router.delete("/services/{sid}")
async def delete_service(sid: str, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    await db.services.update_one({"id": sid, "business_id": biz["id"]}, {"$set": {"is_active": False}})
    return {"success": True}


class ReorderReq(BaseModel):
    ordered_ids: list


@router.put("/services/reorder")
async def reorder_services(req: ReorderReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    for i, sid in enumerate(req.ordered_ids):
        await db.services.update_one({"id": sid, "business_id": biz["id"]}, {"$set": {"sort_order": i}})
    return {"success": True}


# ---------- Staff ----------
class StaffReq(BaseModel):
    name: str
    email: str = ""
    phone: str = ""
    avatar_url: Optional[str] = None
    service_ids: list = []
    is_active: bool = True


@router.get("/staff")
async def list_staff(user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    items = await db.staff.find({"business_id": biz["id"]}, {"_id": 0}).to_list(500)
    return {"success": True, "data": items}


@router.post("/staff")
async def create_staff(req: StaffReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    plan = await get_plan_for_business(biz["id"])
    count = await db.staff.count_documents({"business_id": biz["id"], "is_active": True})
    if count >= PLAN_LIMITS[plan]["max_staff"]:
        raise HTTPException(403, f"Your {plan} plan allows up to {PLAN_LIMITS[plan]['max_staff']} staff. Upgrade to add more.")
    doc = {"id": new_id("stf_"), "business_id": biz["id"], "name": req.name, "email": req.email,
           "phone": req.phone, "avatar_url": req.avatar_url, "service_ids": req.service_ids,
           "is_active": req.is_active, "availability": None, "created_at": iso(now_utc())}
    await db.staff.insert_one(doc)
    doc.pop("_id", None)
    return {"success": True, "data": doc}


@router.put("/staff/{sid}")
async def update_staff(sid: str, req: StaffReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    s = await db.staff.find_one({"id": sid, "business_id": biz["id"]})
    if not s:
        raise HTTPException(404, "Staff not found")
    await db.staff.update_one({"id": sid}, {"$set": {
        "name": req.name, "email": req.email, "phone": req.phone, "avatar_url": req.avatar_url,
        "service_ids": req.service_ids, "is_active": req.is_active}})
    return {"success": True, "data": await db.staff.find_one({"id": sid}, {"_id": 0})}


@router.delete("/staff/{sid}")
async def delete_staff(sid: str, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    await db.staff.update_one({"id": sid, "business_id": biz["id"]}, {"$set": {"is_active": False}})
    return {"success": True}


class AvailReq(BaseModel):
    availability: list  # list of {day_of_week, open_time, close_time, is_closed}


@router.put("/staff/{sid}/availability")
async def staff_availability(sid: str, req: AvailReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    await db.staff.update_one({"id": sid, "business_id": biz["id"]}, {"$set": {"availability": req.availability}})
    return {"success": True}


# ---------- Clients ----------
class ClientReq(BaseModel):
    name: str
    email: str = ""
    phone: str = ""
    notes: str = ""


@router.get("/clients")
async def list_clients(user: dict = Depends(get_current_user), search: str = ""):
    biz = await biz_or_403(user)
    q = {"business_id": biz["id"]}
    if search:
        q["$or"] = [{"name": {"$regex": search, "$options": "i"}}, {"email": {"$regex": search, "$options": "i"}}]
    items = await db.customers.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
    for c in items:
        bks = await db.bookings.find({"customer_id": c["id"]}, {"_id": 0}).to_list(1000)
        c["total_bookings"] = len(bks)
        c["total_spent"] = sum(b.get("total_price", 0) for b in bks if b.get("status") in ("CONFIRMED", "COMPLETED"))
    return {"success": True, "data": items}


@router.post("/clients")
async def create_client(req: ClientReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    doc = {"id": new_id("cus_"), "business_id": biz["id"], "name": req.name, "email": req.email,
           "phone": req.phone, "notes": req.notes, "created_at": iso(now_utc())}
    await db.customers.insert_one(doc)
    doc.pop("_id", None)
    return {"success": True, "data": doc}


@router.get("/clients/export")
async def export_clients(user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    items = await db.customers.find({"business_id": biz["id"]}, {"_id": 0}).to_list(5000)
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["Name", "Email", "Phone", "Notes", "Created"])
    for c in items:
        w.writerow([c.get("name"), c.get("email"), c.get("phone"), c.get("notes"), c.get("created_at")])
    out.seek(0)
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=clients.csv"})


@router.get("/clients/{cid}")
async def get_client(cid: str, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    c = await db.customers.find_one({"id": cid, "business_id": biz["id"]}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Client not found")
    bks = await db.bookings.find({"customer_id": cid}, {"_id": 0}).sort("start_time", -1).to_list(500)
    for b in bks:
        svc = await db.services.find_one({"id": b.get("service_id")}, {"_id": 0})
        b["service_name"] = svc["name"] if svc else ""
    c["bookings"] = bks
    c["total_spent"] = sum(b.get("total_price", 0) for b in bks if b.get("status") in ("CONFIRMED", "COMPLETED"))
    return {"success": True, "data": c}


@router.put("/clients/{cid}")
async def update_client(cid: str, req: ClientReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    await db.customers.update_one({"id": cid, "business_id": biz["id"]}, {"$set": req.model_dump()})
    return {"success": True, "data": await db.customers.find_one({"id": cid}, {"_id": 0})}


# ---------- Bookings ----------
class BookingReq(BaseModel):
    service_id: str
    staff_id: str
    customer_id: Optional[str] = None
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    date: str
    start_time: str  # ISO
    notes: str = ""


async def enrich_booking(b: dict) -> dict:
    svc = await db.services.find_one({"id": b.get("service_id")}, {"_id": 0})
    stf = await db.staff.find_one({"id": b.get("staff_id")}, {"_id": 0})
    cust = await db.customers.find_one({"id": b.get("customer_id")}, {"_id": 0})
    return {**b, "service_name": svc["name"] if svc else "", "service_color": svc.get("color") if svc else "#d4a843",
            "staff_name": stf["name"] if stf else "Any", "customer_name": cust["name"] if cust else "",
            "customer_email": cust.get("email") if cust else "", "customer_phone": cust.get("phone") if cust else ""}


@router.get("/bookings")
async def list_bookings(user: dict = Depends(get_current_user), status: str = "", staff_id: str = "",
                        date_from: str = "", date_to: str = "", search: str = ""):
    biz = await biz_or_403(user)
    q = {"business_id": biz["id"]}
    if status:
        q["status"] = status
    else:
        q["status"] = {"$ne": "PENDING_PAYMENT"}
    if staff_id:
        q["staff_id"] = staff_id
    if date_from:
        q.setdefault("date", {})["$gte"] = date_from
    if date_to:
        q.setdefault("date", {})["$lte"] = date_to
    items = await db.bookings.find(q, {"_id": 0}).sort("start_time", -1).to_list(2000)
    enriched = [await enrich_booking(b) for b in items]
    if search:
        s = search.lower()
        enriched = [b for b in enriched if s in (b["customer_name"] or "").lower() or s in (b["customer_email"] or "").lower()]
    return {"success": True, "data": enriched}


@router.post("/bookings")
async def create_booking(req: BookingReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    svc = await db.services.find_one({"id": req.service_id, "business_id": biz["id"]}, {"_id": 0})
    if not svc:
        raise HTTPException(404, "Service not found")
    cid = req.customer_id
    if not cid:
        existing = await db.customers.find_one({"business_id": biz["id"], "email": (req.customer_email or "").lower()}) if req.customer_email else None
        if existing:
            cid = existing["id"]
        else:
            cid = new_id("cus_")
            await db.customers.insert_one({"id": cid, "business_id": biz["id"], "name": req.customer_name or "Guest",
                                           "email": (req.customer_email or "").lower(), "phone": req.customer_phone or "",
                                           "notes": "", "created_at": iso(now_utc())})
    start = datetime.fromisoformat(req.start_time)
    end = start + timedelta(minutes=svc["duration"])
    doc = {"id": new_id("bk_"), "business_id": biz["id"], "service_id": req.service_id, "staff_id": req.staff_id,
           "customer_id": cid, "date": req.date, "start_time": iso(start), "end_time": iso(end),
           "status": "CONFIRMED", "notes": req.notes, "total_price": svc["price"],
           "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.bookings.insert_one(doc)
    await audit_log(user["id"], "BOOKING_CREATED", "Booking", doc["id"], {"manual": True})
    return {"success": True, "data": await enrich_booking({k: v for k, v in doc.items() if k != "_id"})}


@router.get("/bookings/{bid}")
async def get_booking(bid: str, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    b = await db.bookings.find_one({"id": bid, "business_id": biz["id"]}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Booking not found")
    return {"success": True, "data": await enrich_booking(b)}


class StatusReq(BaseModel):
    status: str


@router.put("/bookings/{bid}/status")
async def update_booking_status(bid: str, req: StatusReq, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    b = await db.bookings.find_one({"id": bid, "business_id": biz["id"]}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Booking not found")
    await db.bookings.update_one({"id": bid}, {"$set": {"status": req.status, "updated_at": iso(now_utc())}})
    await audit_log(user["id"], "BOOKING_STATUS_CHANGED", "Booking", bid, {"status": req.status})
    if req.status == "CANCELLED":
        cust = await db.customers.find_one({"id": b.get("customer_id")}, {"_id": 0})
        if cust and cust.get("email"):
            await email_cancellation(cust["email"], cust["name"], biz["name"], b.get("date", ""))
    return {"success": True}


@router.delete("/bookings/{bid}")
async def cancel_booking(bid: str, user: dict = Depends(get_current_user)):
    biz = await biz_or_403(user)
    await db.bookings.update_one({"id": bid, "business_id": biz["id"]}, {"$set": {"status": "CANCELLED", "updated_at": iso(now_utc())}})
    return {"success": True}
