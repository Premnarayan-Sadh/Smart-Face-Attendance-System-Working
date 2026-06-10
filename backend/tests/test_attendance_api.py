"""Backend API tests for Smart Face Attendance System."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://smart-checkin-11.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"
DESCRIPTOR = [0.1] * 128
FAR_DESCRIPTOR = [0.9] * 128


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ---------- Health ----------
def test_root_ok():
    r = requests.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# ---------- Auth ----------
def test_login_success():
    r = requests.post(f"{API}/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    d = r.json()
    assert d["access_token"]
    assert d["username"] == "admin"


def test_login_wrong_password():
    r = requests.post(f"{API}/auth/login", json={"username": "admin", "password": "wrong"})
    assert r.status_code == 401


def test_me_requires_token():
    r = requests.get(f"{API}/auth/me")
    assert r.status_code in (401, 403)


def test_me_returns_user(auth_headers):
    r = requests.get(f"{API}/auth/me", headers=auth_headers)
    assert r.status_code == 200
    d = r.json()
    assert d["username"] == "admin"
    assert d["role"] == "admin"


def test_change_password_then_revert(auth_headers):
    r = requests.post(f"{API}/auth/change-password", headers=auth_headers,
                      json={"current_password": "admin123", "new_password": "newpass123"})
    assert r.status_code == 200, r.text
    # login with new
    r2 = requests.post(f"{API}/auth/login", json={"username": "admin", "password": "newpass123"})
    assert r2.status_code == 200
    new_tok = r2.json()["access_token"]
    # revert
    r3 = requests.post(f"{API}/auth/change-password",
                       headers={"Authorization": f"Bearer {new_tok}"},
                       json={"current_password": "newpass123", "new_password": "admin123"})
    assert r3.status_code == 200
    # confirm admin123 works again
    assert requests.post(f"{API}/auth/login", json={"username": "admin", "password": "admin123"}).status_code == 200


# ---------- Settings ----------
def test_settings_requires_auth():
    r = requests.get(f"{API}/settings")
    assert r.status_code in (401, 403)


def test_settings_public_no_auth():
    r = requests.get(f"{API}/settings/public")
    assert r.status_code == 200
    d = r.json()
    assert "company_lat" in d and "company_lng" in d and "radius_meters" in d


def test_update_settings_for_geofence(auth_headers):
    payload = {
        "company_lat": 12.9716,
        "company_lng": 77.5946,
        "radius_meters": 10000,
        "match_threshold": 0.5,
        "timezone": "UTC",
        "google_sheet_id": "test-sheet-id",
        "google_sheet_enabled": False,
        "updated_at": "",
    }
    r = requests.put(f"{API}/settings", headers=auth_headers, json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["company_lat"] == 12.9716
    assert d["radius_meters"] == 10000
    assert d["google_sheet_id"] == "test-sheet-id"


# ---------- Employees CRUD ----------
EMP_STATE = {}


def test_employees_require_auth():
    assert requests.get(f"{API}/employees").status_code in (401, 403)


def test_create_employee(auth_headers):
    eid = f"TEST_{uuid.uuid4().hex[:6]}"
    body = {
        "employee_id": eid,
        "name": "TEST Face User",
        "department": "QA",
        "shift_hours": "9-6",
        "mobile": "1234567890",
        "status": "active",
        "face_samples": [{"pose": "front", "descriptor": DESCRIPTOR}],
    }
    r = requests.post(f"{API}/employees", headers=auth_headers, json=body)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["employee_id"] == eid
    assert d["name"] == "TEST Face User"
    assert "id" in d
    EMP_STATE["id"] = d["id"]
    EMP_STATE["employee_id"] = eid


def test_duplicate_employee_id(auth_headers):
    body = {
        "employee_id": EMP_STATE["employee_id"],
        "name": "Dup",
        "face_samples": [{"pose": "front", "descriptor": DESCRIPTOR}],
    }
    r = requests.post(f"{API}/employees", headers=auth_headers, json=body)
    assert r.status_code == 400


def test_list_and_search_employees(auth_headers):
    r = requests.get(f"{API}/employees", headers=auth_headers)
    assert r.status_code == 200
    assert any(e["id"] == EMP_STATE["id"] for e in r.json())
    r2 = requests.get(f"{API}/employees", headers=auth_headers, params={"q": EMP_STATE["employee_id"]})
    assert r2.status_code == 200
    assert any(e["id"] == EMP_STATE["id"] for e in r2.json())


def test_get_employee(auth_headers):
    r = requests.get(f"{API}/employees/{EMP_STATE['id']}", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["employee_id"] == EMP_STATE["employee_id"]


def test_patch_employee(auth_headers):
    r = requests.patch(f"{API}/employees/{EMP_STATE['id']}", headers=auth_headers,
                       json={"department": "Engineering"})
    assert r.status_code == 200
    assert r.json()["department"] == "Engineering"


# ---------- Attendance flow ----------
def test_attendance_outside_geofence():
    # far point
    r = requests.post(f"{API}/attendance/check",
                      json={"descriptor": DESCRIPTOR, "lat": 0.0, "lng": 0.0})
    assert r.status_code == 200
    assert r.json()["status"] == "outside_geofence"


def test_attendance_not_recognized():
    # inside geofence (same point as settings)
    r = requests.post(f"{API}/attendance/check",
                      json={"descriptor": FAR_DESCRIPTOR, "lat": 12.9716, "lng": 77.5946})
    assert r.status_code == 200
    assert r.json()["status"] == "not_recognized"


def test_attendance_check_in():
    r = requests.post(f"{API}/attendance/check",
                      json={"descriptor": DESCRIPTOR, "lat": 12.9716, "lng": 77.5946})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["status"] == "check_in", d
    assert d["employee"]["employee_id"] == EMP_STATE["employee_id"]


def test_attendance_check_out():
    r = requests.post(f"{API}/attendance/check",
                      json={"descriptor": DESCRIPTOR, "lat": 12.9716, "lng": 77.5946})
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "check_out", d
    assert "total_hours" in d


def test_attendance_already_checked_out():
    r = requests.post(f"{API}/attendance/check",
                      json={"descriptor": DESCRIPTOR, "lat": 12.9716, "lng": 77.5946})
    assert r.status_code == 200
    assert r.json()["status"] == "already_checked_out"


# ---------- Attendance listing & stats ----------
def test_attendance_list_with_filters(auth_headers):
    r = requests.get(f"{API}/attendance", headers=auth_headers,
                     params={"employee_id": EMP_STATE["employee_id"]})
    assert r.status_code == 200
    docs = r.json()
    assert any(d["employee_id"] == EMP_STATE["employee_id"] for d in docs)


def test_attendance_today(auth_headers):
    r = requests.get(f"{API}/attendance/today", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_dashboard_stats(auth_headers):
    r = requests.get(f"{API}/dashboard/stats", headers=auth_headers)
    assert r.status_code == 200
    d = r.json()
    for k in ("total_employees", "present_today", "absent_today", "checked_out_today", "date"):
        assert k in d


# ---------- Reports ----------
def test_export_csv(auth_headers):
    r = requests.get(f"{API}/reports/export", headers=auth_headers, params={"format": "csv"})
    assert r.status_code == 200
    assert "text/csv" in r.headers.get("content-type", "")
    assert "attendance.csv" in r.headers.get("content-disposition", "")
    assert r.content.startswith(b"Date,Employee ID")


def test_export_xlsx(auth_headers):
    r = requests.get(f"{API}/reports/export", headers=auth_headers, params={"format": "xlsx"})
    assert r.status_code == 200
    assert "spreadsheetml" in r.headers.get("content-type", "")
    assert "attendance.xlsx" in r.headers.get("content-disposition", "")
    assert r.content[:2] == b"PK"  # xlsx is a zip


# ---------- Cleanup ----------
def test_zzz_delete_employee(auth_headers):
    r = requests.delete(f"{API}/employees/{EMP_STATE['id']}", headers=auth_headers)
    assert r.status_code == 200
    # confirm 404 after delete
    r2 = requests.get(f"{API}/employees/{EMP_STATE['id']}", headers=auth_headers)
    assert r2.status_code == 404
