from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone
import uuid


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# ---------- Admin ----------
class AdminUser(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    username: str
    password_hash: str
    created_at: str = Field(default_factory=now_iso)


class LoginIn(BaseModel):
    username: str
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


# ---------- Employee ----------
class FaceSample(BaseModel):
    pose: str  # front, left, right, up, down
    descriptor: List[float]  # 128-d face-api.js descriptor


class EmployeeBase(BaseModel):
    employee_id: str
    name: str
    department: str = ""
    shift_hours: str = ""
    mobile: str = ""
    status: str = "active"  # active | inactive


class EmployeeCreate(EmployeeBase):
    face_samples: List[FaceSample] = []


class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    department: Optional[str] = None
    shift_hours: Optional[str] = None
    mobile: Optional[str] = None
    status: Optional[str] = None
    face_samples: Optional[List[FaceSample]] = None


class Employee(EmployeeBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    face_samples: List[FaceSample] = []
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


# ---------- Attendance ----------
class AttendanceRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    date: str  # YYYY-MM-DD
    employee_id: str
    employee_name: str
    check_in: Optional[str] = None  # ISO datetime
    check_out: Optional[str] = None
    total_hours: Optional[float] = None
    status: str = "present"  # present | late | absent
    check_in_lat: Optional[float] = None
    check_in_lng: Optional[float] = None
    check_out_lat: Optional[float] = None
    check_out_lng: Optional[float] = None


class CheckInRequest(BaseModel):
    descriptor: List[float]
    lat: float
    lng: float


# ---------- Settings ----------
class GeofenceSettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    company_lat: float = 0.0
    company_lng: float = 0.0
    radius_meters: int = 100
    match_threshold: float = 0.5  # max euclidean distance for face-api descriptors
    timezone: str = "UTC"
    google_sheet_id: str = ""
    google_sheet_enabled: bool = False
    updated_at: str = Field(default_factory=now_iso)
