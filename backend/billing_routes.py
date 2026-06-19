import os
from datetime import timedelta
from fastapi import APIRouter, Request, Depends, HTTPException
from pydantic import BaseModel
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
from deps import db, new_id, now_utc, iso, get_current_user, audit_log
from emails import send_email

router = APIRouter(prefix="/api/billing")

STRIPE_KEY = os.environ.get("STRIPE_API_KEY")

PLAN_PRICES = {
    "STARTER": 29.0,
    "PROFESSIONAL": 59.0,
    "ENTERPRISE": 119.0,
}


class CheckoutReq(BaseModel):
    plan: str
    origin_url: str


@router.post("/create-checkout")
async def create_checkout(req: CheckoutReq, request: Request, user: dict = Depends(get_current_user)):
    if req.plan not in PLAN_PRICES:
        raise HTTPException(400, "Invalid plan")
    amount = PLAN_PRICES[req.plan]
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_KEY, webhook_url=webhook_url)
    success_url = f"{req.origin_url}/dashboard/billing?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{req.origin_url}/dashboard/billing"
    metadata = {"user_id": user["id"], "business_id": user.get("business_id") or "", "plan": req.plan}
    session = await stripe_checkout.create_checkout_session(CheckoutSessionRequest(
        amount=amount, currency="usd", success_url=success_url, cancel_url=cancel_url, metadata=metadata))
    await db.payment_transactions.insert_one({
        "id": new_id("pay_"), "session_id": session.session_id, "user_id": user["id"],
        "business_id": user.get("business_id"), "plan": req.plan, "amount": amount, "currency": "usd",
        "metadata": metadata, "status": "initiated", "payment_status": "pending",
        "created_at": iso(now_utc()), "updated_at": iso(now_utc())})
    return {"success": True, "data": {"url": session.url, "session_id": session.session_id}}


@router.get("/checkout-status/{session_id}")
async def checkout_status(session_id: str, request: Request, user: dict = Depends(get_current_user)):
    host_url = str(request.base_url)
    stripe_checkout = StripeCheckout(api_key=STRIPE_KEY, webhook_url=f"{host_url}api/webhook/stripe")
    status = await stripe_checkout.get_checkout_status(session_id)
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if txn and txn["payment_status"] != "paid" and status.payment_status == "paid":
        await db.payment_transactions.update_one({"session_id": session_id},
            {"$set": {"status": status.status, "payment_status": status.payment_status, "updated_at": iso(now_utc())}})
        await _activate_plan(txn["business_id"], txn["user_id"], txn["plan"])
    return {"success": True, "data": {"status": status.status, "payment_status": status.payment_status,
            "plan": txn["plan"] if txn else None}}


async def _activate_plan(business_id, user_id, plan):
    sub = {
        "plan": plan, "status": "ACTIVE",
        "current_period_start": iso(now_utc()),
        "current_period_end": iso(now_utc() + timedelta(days=30)),
        "cancel_at_period_end": False, "updated_at": iso(now_utc()),
    }
    existing = await db.subscriptions.find_one({"business_id": business_id})
    if existing:
        await db.subscriptions.update_one({"business_id": business_id}, {"$set": sub})
    else:
        await db.subscriptions.insert_one({"id": new_id("sub_"), "user_id": user_id, "business_id": business_id,
                                           "stripe_customer_id": None, "stripe_subscription_id": None,
                                           "created_at": iso(now_utc()), **sub})
    await audit_log(user_id, "SUBSCRIPTION_ACTIVATED", "Subscription", business_id, {"plan": plan})


@router.get("/subscription")
async def get_subscription(user: dict = Depends(get_current_user)):
    sub = await db.subscriptions.find_one({"business_id": user.get("business_id")}, {"_id": 0})
    return {"success": True, "data": sub}


@router.post("/cancel")
async def cancel_subscription(user: dict = Depends(get_current_user)):
    await db.subscriptions.update_one({"business_id": user.get("business_id")},
        {"$set": {"cancel_at_period_end": True, "status": "CANCELLED", "updated_at": iso(now_utc())}})
    await audit_log(user["id"], "SUBSCRIPTION_CANCELLED", "Subscription", user.get("business_id"), {})
    return {"success": True}


# Stripe webhook (signature handled by emergentintegrations)
webhook_router = APIRouter(prefix="/api")


@webhook_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature")
    host_url = str(request.base_url)
    stripe_checkout = StripeCheckout(api_key=STRIPE_KEY, webhook_url=f"{host_url}api/webhook/stripe")
    try:
        resp = await stripe_checkout.handle_webhook(body, sig)
    except Exception:
        return {"received": True}
    if resp.payment_status == "paid":
        txn = await db.payment_transactions.find_one({"session_id": resp.session_id}, {"_id": 0})
        if txn and txn["payment_status"] != "paid":
            await db.payment_transactions.update_one({"session_id": resp.session_id},
                {"$set": {"payment_status": "paid", "status": "complete", "updated_at": iso(now_utc())}})
            await _activate_plan(txn["business_id"], txn["user_id"], txn["plan"])
    return {"received": True}
