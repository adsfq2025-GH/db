import os
from deps import db, new_id, now_utc, iso, hash_password

PLANS = [
    {"slug": "FREE", "name": "Free", "price": 0, "interval": "MONTHLY", "stripe_price_id": "",
     "max_staff": 1, "max_services": 3, "max_bookings_per_month": 20, "is_active": True,
     "features": ["1 staff member", "3 services", "20 bookings/month", "Branded booking page (Diamond Booking)"]},
    {"slug": "STARTER", "name": "Starter", "price": 29, "interval": "MONTHLY", "stripe_price_id": "",
     "max_staff": 3, "max_services": 10, "max_bookings_per_month": 100, "is_active": True,
     "features": ["3 staff members", "10 services", "100 bookings/month", "Remove Diamond Booking branding", "Email notifications"]},
    {"slug": "PROFESSIONAL", "name": "Professional", "price": 59, "interval": "MONTHLY", "stripe_price_id": "",
     "max_staff": 10, "max_services": 9999, "max_bookings_per_month": 999999, "is_active": True,
     "features": ["10 staff members", "Unlimited services", "Unlimited bookings", "Email reminders (24h)", "Priority support", "Advanced analytics"]},
    {"slug": "ENTERPRISE", "name": "Enterprise", "price": 119, "interval": "MONTHLY", "stripe_price_id": "",
     "max_staff": 9999, "max_services": 9999, "max_bookings_per_month": 999999, "is_active": True,
     "features": ["Unlimited everything", "Custom domain support", "API access", "Dedicated support", "White-glove onboarding"]},
]


async def seed():
    # Super admin
    email = os.environ.get("SUPER_ADMIN_EMAIL", "").lower()
    password = os.environ.get("SUPER_ADMIN_PASSWORD", "")
    if email and password:
        existing = await db.users.find_one({"email": email})
        if not existing:
            await db.users.insert_one({
                "id": new_id("user_"), "email": email, "password_hash": hash_password(password),
                "name": "Platform Admin", "role": "SUPER_ADMIN", "email_verified": True, "image": None,
                "is_active": True, "business_id": None, "last_login_at": None,
                "created_at": iso(now_utc()), "updated_at": iso(now_utc())})
            print("Super Admin created successfully")
        elif existing.get("role") != "SUPER_ADMIN":
            await db.users.update_one({"email": email}, {"$set": {"role": "SUPER_ADMIN"}})
            print("Super Admin role applied")
        else:
            print("Super Admin already exists")

    # Plans
    for p in PLANS:
        if not await db.subscription_plans.find_one({"slug": p["slug"]}):
            await db.subscription_plans.insert_one({"id": new_id("plan_"), **p})
    print("Subscription plans seeded")

    # Platform settings singleton
    if not await db.platform_settings.find_one({"id": "1"}):
        await db.platform_settings.insert_one({
            "id": "1", "platform_name": "Diamond Booking", "support_email": "support@diamond-booking.com",
            "maintenance_mode": False, "default_trial_days": 14, "terms_url": "/terms", "privacy_url": "/privacy",
            "notify_new_signup": True, "notify_payment_failure": True, "notify_subscription_upgrade": True,
            "updated_at": iso(now_utc())})
    print("Platform settings seeded")

    # Indexes
    await db.businesses.create_index("slug")
    await db.bookings.create_index("date")
    await db.bookings.create_index("business_id")
    await db.customers.create_index([("email", 1), ("business_id", 1)])
    await db.users.create_index("email")
    await db.users.create_index("role")
    await db.audit_logs.create_index("action")
    await db.audit_logs.create_index("created_at")
    await db.user_sessions.create_index("session_token")
