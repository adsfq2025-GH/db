import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from deps import db
from seed import seed
from auth_routes import router as auth_router
from owner_routes import router as owner_router
from public_routes import router as public_router
from billing_routes import router as billing_router, webhook_router
from superadmin_routes import router as superadmin_router

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await seed()
    yield


app = FastAPI(title="Diamond Booking API", lifespan=lifespan)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/plans")
async def public_plans():
    plans = await db.subscription_plans.find({"is_active": True}, {"_id": 0}).sort("price", 1).to_list(50)
    return {"success": True, "data": plans}


@app.get("/api/platform-status")
async def platform_status():
    s = await db.platform_settings.find_one({"id": "1"}, {"_id": 0})
    return {"success": True, "data": {"maintenance_mode": s.get("maintenance_mode", False) if s else False,
                                      "platform_name": s.get("platform_name", "Diamond Booking") if s else "Diamond Booking"}}


app.include_router(auth_router)
app.include_router(owner_router)
app.include_router(public_router)
app.include_router(billing_router)
app.include_router(webhook_router)
app.include_router(superadmin_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)
