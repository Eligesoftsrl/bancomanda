# Extra regression: profili/rider/incasso ritirato - permessi, owner-only, cancellazione profilo, isolamento tenant
import uuid

import pytest
import requests

from test_change_password import BASE_URL, EMAIL, PWD, login

DAY = "2031-01-17"
STAFF_PWD = "TEST_Staff123!"
GIORGIO_EMAIL = "titolare@giorgiobistrot.it"
GIORGIO_PWD = "Giorgio-2XA9-ZSWF"


def h(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
def ctx():
    owner = login(EMAIL, PWD).json()["access_token"]
    requests.post(f"{BASE_URL}/api/menus", headers=h(owner), json={"date": DAY}, timeout=30)
    data = {"owner": owner, "orders": [], "staff": [], "profiles": [], "riders": []}
    yield data
    for oid in data["orders"]:
        requests.delete(f"{BASE_URL}/api/orders/{oid}", headers=h(owner), timeout=30)
    for sid in data["staff"]:
        requests.delete(f"{BASE_URL}/api/owner/team/{sid}", headers=h(owner), timeout=30)
    for pid in data["profiles"]:
        requests.delete(f"{BASE_URL}/api/owner/profiles/{pid}", headers=h(owner), timeout=30)
    for rid in data["riders"]:  # riders have no delete: deactivate
        requests.put(f"{BASE_URL}/api/owner/riders/{rid}", headers=h(owner), json={"active": False}, timeout=30)


def new_staff(ctx, body):
    username = f"test.{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(ctx["owner"]), timeout=30,
                      json={"name": "TEST_Persona", "username": username, "password": STAFF_PWD, **body})
    assert r.status_code == 201, r.text
    ctx["staff"].append(r.json()["id"])
    return r.json(), login(username, STAFF_PWD).json()["access_token"]


def new_order(ctx, service="da_consegnare", price=10.0):
    r = requests.post(f"{BASE_URL}/api/orders?menu_date={DAY}", headers=h(ctx["owner"]), timeout=30,
                      json={"channel": "telefono", "serviceType": service, "customerName": "TEST_RiderX"})
    assert r.status_code == 200, r.text
    oid = r.json()["id"]
    ctx["orders"].append(oid)
    requests.post(f"{BASE_URL}/api/orders/{oid}/items", headers=h(ctx["owner"]), timeout=30,
                  json={"dishName": "Piatto test", "quantity": 1, "customPrice": price})
    return oid


def test_staff_blocked_from_owner_endpoints(ctx):
    _, tok = new_staff(ctx, {"permissions": {"sections": ["orders", "reports"], "revenue": True, "cashCollect": True}})
    for p in ("/api/owner/profiles", "/api/owner/riders", "/api/owner/team"):
        assert requests.get(f"{BASE_URL}{p}", headers=h(tok), timeout=30).status_code == 403, p
    assert requests.post(f"{BASE_URL}/api/owner/riders", headers=h(tok), json={"name": "TEST_X"}, timeout=30).status_code == 403
    r = requests.get(f"{BASE_URL}/api/riders", headers=h(tok), timeout=30)
    assert r.status_code == 200 and isinstance(r.json(), list)
    ctx["full_staff"] = tok


def test_no_revenue_no_cash_gets_403(ctx):
    _, tok = new_staff(ctx, {"permissions": {"sections": ["orders", "reports"], "revenue": False, "cashCollect": False}})
    assert requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(tok), timeout=30).status_code == 403


def test_cash_only_staff_no_range_summary(ctx):
    _, tok = new_staff(ctx, {"permissions": {"sections": ["reports"], "revenue": False, "cashCollect": True}})
    assert requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(tok), timeout=30).status_code == 200
    r = requests.get(f"{BASE_URL}/api/reports/range-summary?start_date={DAY}&end_date={DAY}", headers=h(tok), timeout=30)
    assert r.status_code == 403
    ctx["cash_staff"] = tok


def test_rider_crud_and_assign(ctx):
    r = requests.post(f"{BASE_URL}/api/owner/riders", headers=h(ctx["owner"]), json={"name": "TEST_RiderX", "phone": "333"}, timeout=30)
    assert r.status_code == 201 and r.json()["active"] is True
    rid = r.json()["id"]
    ctx["riders"].append(rid)
    assert requests.post(f"{BASE_URL}/api/owner/riders", headers=h(ctx["owner"]), json={"name": "A"}, timeout=30).status_code == 422
    r = requests.put(f"{BASE_URL}/api/owner/riders/{rid}", headers=h(ctx["owner"]), json={"phone": "444"}, timeout=30)
    assert r.json()["phone"] == "444" and r.json()["name"] == "TEST_RiderX"
    oid = new_order(ctx)
    assert requests.put(f"{BASE_URL}/api/orders/{oid}/rider", headers=h(ctx["owner"]), json={"riderId": "bad"}, timeout=30).status_code == 404
    r = requests.put(f"{BASE_URL}/api/orders/{oid}/rider", headers=h(ctx["owner"]), json={"riderId": rid}, timeout=30)
    assert r.status_code == 200 and r.json()["riderId"] == rid
    # unassign
    r = requests.put(f"{BASE_URL}/api/orders/{oid}/rider", headers=h(ctx["owner"]), json={"riderId": None}, timeout=30)
    assert r.json()["riderId"] is None and r.json()["riderName"] is None
    requests.put(f"{BASE_URL}/api/orders/{oid}/rider", headers=h(ctx["owner"]), json={"riderId": rid}, timeout=30)
    # staff can assign rider (orders section)
    r = requests.put(f"{BASE_URL}/api/orders/{oid}/rider", headers=h(ctx["full_staff"]), json={"riderId": rid}, timeout=30)
    assert r.status_code == 200
    ctx["rid"], ctx["oid"] = rid, oid
    # second order without rider
    ctx["oid2"] = new_order(ctx, price=5.5)


def test_report_filters_and_collect_toggle(ctx):
    rep = requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(ctx["owner"]), timeout=30).json()
    assert rep["totals"]["orders"] == 2 and rep["totals"]["total"] == 15.5
    none = requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}&rider_id=", headers=h(ctx["owner"]), timeout=30).json()
    assert [o["id"] for o in none["orders"]] == [ctx["oid2"]]
    r = requests.put(f"{BASE_URL}/api/orders/{ctx['oid']}/cash-collected", headers=h(ctx["cash_staff"]), json={"collected": True}, timeout=30)
    assert r.status_code == 200 and r.json()["cashCollectedAt"]
    rep = requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(ctx["owner"]), timeout=30).json()
    assert rep["totals"]["collected"] == 10.0 and rep["totals"]["toCollect"] == 5.5
    r = requests.put(f"{BASE_URL}/api/orders/{ctx['oid']}/cash-collected", headers=h(ctx["owner"]), json={"collected": False}, timeout=30)
    assert r.json()["cashCollected"] is False and r.json()["cashCollectedBy"] is None


def test_inactive_rider_cannot_be_assigned(ctx):
    requests.put(f"{BASE_URL}/api/owner/riders/{ctx['rid']}", headers=h(ctx["owner"]), json={"active": False}, timeout=30)
    r = requests.put(f"{BASE_URL}/api/orders/{ctx['oid2']}/rider", headers=h(ctx["owner"]), json={"riderId": ctx["rid"]}, timeout=30)
    assert r.status_code == 404
    allr = requests.get(f"{BASE_URL}/api/owner/riders", headers=h(ctx["owner"]), timeout=30).json()
    assert any(x["id"] == ctx["rid"] and x["active"] is False for x in allr)


def test_profile_delete_keeps_permissions(ctx):
    r = requests.post(f"{BASE_URL}/api/owner/profiles", headers=h(ctx["owner"]), timeout=30, json={
        "name": f"TEST_Prof {uuid.uuid4().hex[:4]}", "permissions": {"sections": ["orders", "menu"], "revenue": True, "cashCollect": False}})
    pid = r.json()["id"]
    ctx["profiles"].append(pid)
    # rename to existing preset -> 409 (case-insensitive)
    assert requests.put(f"{BASE_URL}/api/owner/profiles/{pid}", headers=h(ctx["owner"]), json={"name": "CUCINA"}, timeout=30).status_code == 409
    member, _ = new_staff(ctx, {"profile_id": pid})
    assert requests.delete(f"{BASE_URL}/api/owner/profiles/{pid}", headers=h(ctx["owner"]), timeout=30).status_code == 200
    team = {m["id"]: m for m in requests.get(f"{BASE_URL}/api/owner/team", headers=h(ctx["owner"]), timeout=30).json()}
    m = team[member["id"]]
    assert m["profile_id"] is None and m["permissions"] == {"sections": ["orders", "menu"], "revenue": True, "cashCollect": False}
    assert pid not in [p["id"] for p in requests.get(f"{BASE_URL}/api/owner/profiles", headers=h(ctx["owner"]), timeout=30).json()]
    # deleted profile cannot be used
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(ctx["owner"]), timeout=30,
                      json={"name": "TEST_P", "username": f"test.{uuid.uuid4().hex[:8]}", "password": STAFF_PWD, "profile_id": pid})
    assert r.status_code == 404


def test_tenant_isolation_readonly_giorgio(ctx):
    napoli = {x["id"] for x in requests.get(f"{BASE_URL}/api/owner/riders", headers=h(ctx["owner"]), timeout=30).json()}
    tok = login(GIORGIO_EMAIL, GIORGIO_PWD).json()["access_token"]
    r = requests.get(f"{BASE_URL}/api/riders", headers=h(tok), timeout=30)
    assert r.status_code == 200
    assert not ({x["id"] for x in r.json()} & napoli)
    # cross-tenant order rider assign must 404 (Napoli order from Giorgio token) - no write happens
    r = requests.put(f"{BASE_URL}/api/orders/{ctx['oid']}/cash-collected", headers=h(tok), json={"collected": True}, timeout=30)
    assert r.status_code == 404
