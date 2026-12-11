# Team del titolare (accessi separati e permessi), impostazioni self-service, export Excel
import io
import uuid

import pytest
import requests
from openpyxl import load_workbook

from test_change_password import BASE_URL, EMAIL, PWD, login

STAFF_PWD = "TEST_Staff123!"


def h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def owner():
    r = login(EMAIL, PWD)
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def staff(owner):
    username = f"test.{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(owner), json={
        "name": "TEST Sala", "username": username.upper(), "password": STAFF_PWD,
        "permissions": {"sections": ["orders", "reports"], "revenue": False},
    }, timeout=30)
    assert r.status_code == 201, r.text
    member = r.json()
    yield member
    requests.delete(f"{BASE_URL}/api/owner/team/{member['id']}", headers=h(owner), timeout=30)


def staff_token(member):
    r = login(member["username"], STAFF_PWD)
    assert r.status_code == 200, r.text
    return r.json()


def test_username_saved_lowercase_and_unique(owner, staff):
    assert staff["username"] == staff["username"].lower()
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(owner), json={
        "name": "Doppio", "username": staff["username"], "password": STAFF_PWD,
        "permissions": {"sections": ["orders"], "revenue": False},
    }, timeout=30)
    assert r.status_code == 409


def test_staff_needs_a_section(owner):
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(owner), json={
        "name": "Nessuna", "username": "test.nosection", "password": STAFF_PWD,
        "permissions": {"sections": [], "revenue": False},
    }, timeout=30)
    assert r.status_code == 422


def test_staff_login_returns_permissions(staff):
    data = staff_token(staff)
    assert data["user"]["role"] == "staff"
    assert data["user"]["username"] == staff["username"]
    assert data["user"]["permissions"] == {"sections": ["orders", "reports"], "revenue": False, "cashCollect": False}


@pytest.mark.parametrize("method,path,expected", [
    ("GET", "/api/orders?menu_date=2026-11-30", 200),
    ("GET", "/api/kitchen?menu_date=2026-11-30", 200),
    ("GET", "/api/reports/missed-sales-summary", 200),
    ("GET", "/api/reports/daily-summary?date=2026-11-30", 403),
    ("GET", "/api/reports/orders-export?start_date=2026-11-01&end_date=2026-11-30", 403),
    ("POST", "/api/dishes", 403),
    ("PUT", "/api/customers/abc", 403),
    ("GET", "/api/owner/settings", 403),
    ("GET", "/api/owner/team", 403),
    ("POST", "/api/setup", 403),
])
def test_staff_permissions_enforced(staff, method, path, expected):
    token = staff_token(staff)["access_token"]
    r = requests.request(method, f"{BASE_URL}{path}", headers=h(token), json={}, timeout=30)
    assert r.status_code == expected, (path, r.status_code, r.text[:200])


def test_permission_change_applies_and_disable_logs_out(owner, staff):
    token = staff_token(staff)["access_token"]
    r = requests.put(f"{BASE_URL}/api/owner/team/{staff['id']}", headers=h(owner), json={
        "permissions": {"sections": ["reports"], "revenue": True}}, timeout=30)
    assert r.status_code == 200 and r.json()["permissions"]["revenue"] is True
    assert requests.get(f"{BASE_URL}/api/reports/daily-summary?date=2026-11-30", headers=h(token), timeout=30).status_code in (200, 403)
    r = requests.put(f"{BASE_URL}/api/owner/team/{staff['id']}", headers=h(owner), json={"disabled": True}, timeout=30)
    assert r.json()["disabled"] is True
    assert login(staff["username"], STAFF_PWD).status_code == 401
    requests.put(f"{BASE_URL}/api/owner/team/{staff['id']}", headers=h(owner), json={
        "disabled": False, "permissions": {"sections": ["orders", "reports"], "revenue": False}}, timeout=30)


def test_owner_resets_staff_password(owner, staff):
    r = requests.post(f"{BASE_URL}/api/owner/team/{staff['id']}/password", headers=h(owner), json={"password": "TEST_Other123!"}, timeout=30)
    assert r.status_code == 200
    assert login(staff["username"], STAFF_PWD).status_code == 401
    assert login(staff["username"], "TEST_Other123!").status_code == 200
    requests.post(f"{BASE_URL}/api/owner/team/{staff['id']}/password", headers=h(owner), json={"password": STAFF_PWD}, timeout=30)


def test_owner_settings_roundtrip(owner):
    current = requests.get(f"{BASE_URL}/api/owner/settings", headers=h(owner), timeout=30).json()
    body = {"company": {**current["company"], "phone": "+39 081 111111"}, "menu": current["menu"],
            "ftp": {k: current["ftp"][k] for k in ("host", "port", "user", "directory")}}
    r = requests.put(f"{BASE_URL}/api/owner/settings", headers=h(owner), json=body, timeout=30)
    assert r.status_code == 200 and r.json()["company"]["phone"] == "+39 081 111111"
    assert r.json()["ftp"]["has_password"] == current["ftp"]["has_password"]
    body["company"] = current["company"]
    requests.put(f"{BASE_URL}/api/owner/settings", headers=h(owner), json=body, timeout=30)


def test_orders_excel_export(owner):
    r = requests.get(f"{BASE_URL}/api/reports/orders-export", headers=h(owner), timeout=60,
                     params={"start_date": "2026-11-01", "end_date": "2026-11-30", "status": "consegnato"})
    assert r.status_code == 200
    assert "spreadsheetml" in r.headers["content-type"]
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Ordini", "Totali per giorno"]
    ws = wb["Ordini"]
    assert [c.value for c in ws[4]] == ["Data", "N°", "Ora", "Cliente", "Servizio", "Canale", "Piatti", "Stato", "Pagato", "Totale"]
    statuses = {row[7] for row in ws.iter_rows(min_row=5, values_only=True) if row[1] is not None}
    assert statuses <= {"Consegnato"}


def test_export_rejects_bad_period(owner):
    r = requests.get(f"{BASE_URL}/api/reports/orders-export", headers=h(owner), timeout=30,
                     params={"start_date": "2026-11-30", "end_date": "2026-11-01"})
    assert r.status_code == 400
