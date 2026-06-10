import os
import io
import math
import logging
from pathlib import Path
from datetime import datetime, timezone
from typing import List, Optional

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from models import (
    AdminUser, LoginIn, ChangePasswordIn, TokenOut,
    Employee, EmployeeCreate, EmployeeUpdate, FaceSample,
    AttendanceRecord, CheckInRequest, GeofenceSettings,
    now_iso, new_id,
)
from auth import (
    hash_password, verify_password, create_token, get_current_admin,
)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Smart Face Attendance API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("attendance")


# ---------- Helpers ----------

def haversine_m(lat1, lng1, lat2, lng2) -> float:
    R = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2 * R * math.asin(math.sqrt(a))


def euclidean(a: List[float], b: List[float]) -> float:
    if len(a) != len(b):
        return 9.99
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def strip_id(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


def today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


# ---------- Seed ----------
async def seed_admin():
    existing = await db.admins.find_one({"username": os.environ.get('ADMIN_DEFAULT_USERNAME', 'admin')})
    if existing:
        return
    admin = AdminUser(
        username=os.environ.get('ADMIN_DEFAULT_USERNAME', 'admin'),
        password_hash=hash_password(os.environ.get('ADMIN_DEFAULT_PASSWORD', 'admin123')),
    )
    await db.admins.insert_one(admin.model_dump())
    logger.info("Seeded default admin user")


async def seed_settings():
    existing = await db.settings.find_one({"_key": "geofence"})
    if existing:
        return
    s = GeofenceSettings()
    doc = s.model_dump()
    doc["_key"] = "geofence"
    await db.settings.insert_one(doc)


@app.on_event("startup")
async def on_startup():
    await seed_admin()
    await seed_settings()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


# ---------- Health ----------
@api.get("/")
async def root():
    return {"status": "ok", "service": "smart-face-attendance"}


# ---------- Auth ----------
@api.post("/auth/login", response_model=TokenOut)
async def login(payload: LoginIn):
    user = await db.admins.find_one({"username": payload.username})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(subject=user["username"])
    return TokenOut(access_token=token, username=user["username"])


@api.get("/auth/me")
async def me(admin=Depends(get_current_admin)):
    return {"username": admin["sub"], "role": admin["role"]}


@api.post("/auth/change-password")
async def change_password(body: ChangePasswordIn, admin=Depends(get_current_admin)):
    user = await db.admins.find_one({"username": admin["sub"]})
    if not user or not verify_password(body.current_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password incorrect")
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password too short")
    await db.admins.update_one(
        {"username": admin["sub"]},
        {"$set": {"password_hash": hash_password(body.new_password)}}
    )
    return {"ok": True}


# ---------- Employees ----------
@api.get("/employees", response_model=List[Employee])
async def list_employees(q: Optional[str] = None, admin=Depends(get_current_admin)):
    query = {}
    if q:
        query = {"$or": [
            {"name": {"$regex": q, "$options": "i"}},
            {"employee_id": {"$regex": q, "$options": "i"}},
            {"department": {"$regex": q, "$options": "i"}},
        ]}
    docs = await db.employees.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


@api.get("/employees/{emp_id}", response_model=Employee)
async def get_employee(emp_id: str, admin=Depends(get_current_admin)):
    doc = await db.employees.find_one({"id": emp_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Employee not found")
    return doc


@api.post("/employees", response_model=Employee)
async def create_employee(body: EmployeeCreate, admin=Depends(get_current_admin)):
    exists = await db.employees.find_one({"employee_id": body.employee_id})
    if exists:
        raise HTTPException(400, "Employee ID already exists")
    emp = Employee(**body.model_dump())
    await db.employees.insert_one(emp.model_dump())
    return emp


@api.patch("/employees/{emp_id}", response_model=Employee)
async def update_employee(emp_id: str, body: EmployeeUpdate, admin=Depends(get_current_admin)):
    doc = await db.employees.find_one({"id": emp_id})
    if not doc:
        raise HTTPException(404, "Employee not found")
    updates = {k: v for k, v in body.model_dump(exclude_none=True).items()}
    updates["updated_at"] = now_iso()
    await db.employees.update_one({"id": emp_id}, {"$set": updates})
    doc = await db.employees.find_one({"id": emp_id}, {"_id": 0})
    return doc


@api.delete("/employees/{emp_id}")
async def delete_employee(emp_id: str, admin=Depends(get_current_admin)):
    res = await db.employees.delete_one({"id": emp_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Employee not found")
    return {"ok": True}


# ---------- Settings ----------
@api.get("/settings", response_model=GeofenceSettings)
async def get_settings(admin=Depends(get_current_admin)):
    doc = await db.settings.find_one({"_key": "geofence"}, {"_id": 0, "_key": 0})
    return doc or GeofenceSettings().model_dump()


@api.get("/settings/public")
async def get_public_settings():
    doc = await db.settings.find_one({"_key": "geofence"}, {"_id": 0, "_key": 0})
    if not doc:
        doc = GeofenceSettings().model_dump()
    return {
        "company_lat": doc.get("company_lat", 0.0),
        "company_lng": doc.get("company_lng", 0.0),
        "radius_meters": doc.get("radius_meters", 100),
    }


@api.put("/settings", response_model=GeofenceSettings)
async def update_settings(body: GeofenceSettings, admin=Depends(get_current_admin)):
    body.updated_at = now_iso()
    doc = body.model_dump()
    doc["_key"] = "geofence"
    await db.settings.update_one({"_key": "geofence"}, {"$set": doc}, upsert=True)
    return body


# ---------- Attendance ----------
async def find_best_match(descriptor: List[float], threshold: float):
    """Return (employee, best_distance) or (None, best_distance)."""
    cursor = db.employees.find({"status": "active"}, {"_id": 0})
    best_emp = None
    best_dist = 9.99
    async for emp in cursor:
        for sample in emp.get("face_samples", []):
            d = euclidean(descriptor, sample["descriptor"])
            if d < best_dist:
                best_dist = d
                best_emp = emp
    if best_emp and best_dist <= threshold:
        return best_emp, best_dist
    return None, best_dist


@api.post("/attendance/check")
async def attendance_check(body: CheckInRequest):
    settings_doc = await db.settings.find_one({"_key": "geofence"})
    if not settings_doc:
        settings_doc = GeofenceSettings().model_dump()

    # Geofence check (skip if company_lat/lng both 0 -> not configured)
    if settings_doc.get("company_lat") or settings_doc.get("company_lng"):
        dist_m = haversine_m(
            settings_doc["company_lat"], settings_doc["company_lng"],
            body.lat, body.lng,
        )
        if dist_m > settings_doc.get("radius_meters", 100):
            return {
                "status": "outside_geofence",
                "message": "Outside Company Premises",
                "distance_m": round(dist_m, 1),
            }

    threshold = float(settings_doc.get("match_threshold", 0.5))
    emp, dist = await find_best_match(body.descriptor, threshold)
    if not emp:
        return {
            "status": "not_recognized",
            "message": "Face Not Recognized",
            "best_distance": round(dist, 3),
        }

    date = today_str()
    rec = await db.attendance.find_one({"date": date, "employee_id": emp["employee_id"]}, {"_id": 0})

    now = datetime.now(timezone.utc).isoformat()

    if not rec:
        # Check In
        record = AttendanceRecord(
            date=date,
            employee_id=emp["employee_id"],
            employee_name=emp["name"],
            check_in=now,
            check_in_lat=body.lat,
            check_in_lng=body.lng,
            status="present",
        )
        await db.attendance.insert_one(record.model_dump())
        return {
            "status": "check_in",
            "message": f"Welcome {emp['name']}, Check In Successful",
            "employee": {"name": emp["name"], "employee_id": emp["employee_id"]},
            "time": now,
            "match_distance": round(dist, 3),
        }

    if rec.get("check_in") and not rec.get("check_out"):
        # Check Out
        check_in_dt = datetime.fromisoformat(rec["check_in"])
        check_out_dt = datetime.now(timezone.utc)
        total_h = round((check_out_dt - check_in_dt).total_seconds() / 3600.0, 2)
        await db.attendance.update_one(
            {"date": date, "employee_id": emp["employee_id"]},
            {"$set": {
                "check_out": now,
                "check_out_lat": body.lat,
                "check_out_lng": body.lng,
                "total_hours": total_h,
            }},
        )
        return {
            "status": "check_out",
            "message": f"Welcome {emp['name']}, Check Out Successful",
            "employee": {"name": emp["name"], "employee_id": emp["employee_id"]},
            "time": now,
            "total_hours": total_h,
            "match_distance": round(dist, 3),
        }

    # Already checked out
    return {
        "status": "already_checked_out",
        "message": "Already Checked Out Today",
        "employee": {"name": emp["name"], "employee_id": emp["employee_id"]},
    }


@api.get("/attendance", response_model=List[AttendanceRecord])
async def list_attendance(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    employee_id: Optional[str] = None,
    admin=Depends(get_current_admin),
):
    q = {}
    if employee_id:
        q["employee_id"] = employee_id
    if date_from or date_to:
        q["date"] = {}
        if date_from:
            q["date"]["$gte"] = date_from
        if date_to:
            q["date"]["$lte"] = date_to
    docs = await db.attendance.find(q, {"_id": 0}).sort([("date", -1), ("check_in", -1)]).to_list(5000)
    return docs


@api.get("/attendance/today")
async def attendance_today(admin=Depends(get_current_admin)):
    date = today_str()
    docs = await db.attendance.find({"date": date}, {"_id": 0}).to_list(2000)
    return docs


@api.get("/dashboard/stats")
async def dashboard_stats(admin=Depends(get_current_admin)):
    date = today_str()
    total = await db.employees.count_documents({"status": "active"})
    today_recs = await db.attendance.find({"date": date}, {"_id": 0}).to_list(2000)
    present = len(today_recs)
    checked_out = sum(1 for r in today_recs if r.get("check_out"))
    return {
        "total_employees": total,
        "present_today": present,
        "absent_today": max(0, total - present),
        "checked_out_today": checked_out,
        "date": date,
    }


# ---------- Reports / Export ----------
@api.get("/reports/export")
async def export_attendance(
    format: str = Query("csv", pattern="^(csv|xlsx)$"),
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    employee_id: Optional[str] = None,
    admin=Depends(get_current_admin),
):
    q = {}
    if employee_id:
        q["employee_id"] = employee_id
    if date_from or date_to:
        q["date"] = {}
        if date_from:
            q["date"]["$gte"] = date_from
        if date_to:
            q["date"]["$lte"] = date_to
    docs = await db.attendance.find(q, {"_id": 0}).sort([("date", -1)]).to_list(10000)

    headers = ["Date", "Employee ID", "Employee Name", "Check In", "Check Out", "Total Hours", "Status"]
    rows = []
    for d in docs:
        rows.append([
            d.get("date", ""),
            d.get("employee_id", ""),
            d.get("employee_name", ""),
            d.get("check_in", "") or "",
            d.get("check_out", "") or "",
            d.get("total_hours", "") or "",
            d.get("status", ""),
        ])

    if format == "csv":
        import csv
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(headers)
        w.writerows(rows)
        data = buf.getvalue().encode()
        return StreamingResponse(
            io.BytesIO(data),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=attendance.csv"},
        )
    else:
        import openpyxl
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Attendance"
        ws.append(headers)
        for r in rows:
            ws.append(r)
        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        return StreamingResponse(
            out,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=attendance.xlsx"},
        )


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
