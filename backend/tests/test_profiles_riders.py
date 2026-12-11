# Profili del team, rider sugli ordini da consegnare, incasso ritirato dalla direzione, riepilogo per rider
import uuid

import pytest
import requests

from test_change_password import BASE_URL, EMAIL, PWD, login

DAY = "2031-01-16"  # giorno di prova lontano dai dati reali (Pizzeria Napoli)
STAFF_PWD = "TEST_Staff123!"


def h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def ctx():
    owner = login(EMAIL, PWD).json()["access_token"]
    requests.post(f"{BASE_URL}/api/menus", headers=h(owner), json={"date": DAY}, timeout=30)
    data = {"owner": owner, "orders": [], "staff": [], "profiles": []}
    yield data
    for oid in data["orders"]:
        requests.delete(f"{BASE_URL}/api/orders/{oid}", headers=h(owner), timeout=30)
    for sid in data["staff"]:
        requests.delete(f"{BASE_URL}/api/owner/team/{sid}", headers=h(owner), timeout=30)
    for pid in data["profiles"]:
        requests.delete(f"{BASE_URL}/api/owner/profiles/{pid}", headers=h(owner), timeout=30)


def new_staff(ctx, body):
    username = f"test.{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{BASE_URL}/api/owner/team", headers=h(ctx["owner"]), timeout=30,
                      json={"name": "TEST Persona", "username": username, "password": STAFF_PWD, **body})
    assert r.status_code == 201, r.text
    ctx["staff"].append(r.json()["id"])
    return r.json(), login(username, STAFF_PWD).json()["access_token"]


def new_order(ctx, service="da_consegnare", price=8.0):
    r = requests.post(f"{BASE_URL}/api/orders?menu_date={DAY}", headers=h(ctx["owner"]), timeout=30,
                      json={"channel": "telefono", "serviceType": service, "customerName": "TEST_Rider"})
    assert r.status_code == 200, r.text
    oid = r.json()["id"]
    ctx["orders"].append(oid)
    requests.post(f"{BASE_URL}/api/orders/{oid}/items", headers=h(ctx["owner"]), timeout=30,
                  json={"dishName": "Piatto test", "quantity": 1, "customPrice": price})
    return oid


def test_preset_profiles_exist(ctx):
    names = {p["name"] for p in requests.get(f"{BASE_URL}/api/owner/profiles", headers=h(ctx["owner"]), timeout=30).json()}
    assert {"Banconista", "Banco", "Cucina"} <= names


def test_profile_drives_member_permissions(ctx):
    r = requests.post(f"{BASE_URL}/api/owner/profiles", headers=h(ctx["owner"]), timeout=30, json={
        "name": f"TEST Prof {uuid.uuid4().hex[:4]}", "permissions": {"sections": ["orders"], "revenue": False, "cashCollect": False}})
    assert r.status_code == 201, r.text
    prof = r.json()
    ctx["profiles"].append(prof["id"])
    member, token = new_staff(ctx, {"profile_id": prof["id"]})
    assert member["profile_name"] == prof["name"] and member["permissions"]["sections"] == ["orders"]
    assert requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(token), timeout=30).status_code == 403
    r = requests.put(f"{BASE_URL}/api/owner/profiles/{prof['id']}", headers=h(ctx["owner"]), timeout=30, json={
        "permissions": {"sections": ["orders", "reports"], "revenue": False, "cashCollect": True}})
    assert r.status_code == 200 and r.json()["members"] == 1
    team = {m["id"]: m for m in requests.get(f"{BASE_URL}/api/owner/team", headers=h(ctx["owner"]), timeout=30).json()}
    assert team[member["id"]]["permissions"]["cashCollect"] is True
    assert requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}", headers=h(token), timeout=30).status_code == 200


def test_duplicate_profile_name_rejected(ctx):
    r = requests.post(f"{BASE_URL}/api/owner/profiles", headers=h(ctx["owner"]), timeout=30, json={
        "name": "banconista", "permissions": {"sections": ["orders"]}})
    assert r.status_code == 409


def test_rider_only_on_delivery_orders(ctx):
    rider = requests.post(f"{BASE_URL}/api/owner/riders", headers=h(ctx["owner"]), json={"name": "TEST Rider"}, timeout=30).json()
    ctx["rider"] = rider
    in_store = new_order(ctx, service="in_sede")
    r = requests.put(f"{BASE_URL}/api/orders/{in_store}/rider", headers=h(ctx["owner"]), json={"riderId": rider["id"]}, timeout=30)
    assert r.status_code == 400
    delivery = new_order(ctx)
    r = requests.put(f"{BASE_URL}/api/orders/{delivery}/rider", headers=h(ctx["owner"]), json={"riderId": rider["id"]}, timeout=30)
    assert r.status_code == 200 and r.json()["riderName"] == "TEST Rider"
    ctx["delivery"] = delivery


def test_cash_collected_permissions_and_report(ctx):
    oid = ctx["delivery"]
    _, no_cash = new_staff(ctx, {"permissions": {"sections": ["orders", "reports"], "revenue": True, "cashCollect": False}})
    r = requests.put(f"{BASE_URL}/api/orders/{oid}/cash-collected", headers=h(no_cash), json={"collected": True}, timeout=30)
    assert r.status_code == 403
    _, cash = new_staff(ctx, {"permissions": {"sections": ["reports"], "revenue": False, "cashCollect": True}})
    r = requests.put(f"{BASE_URL}/api/orders/{oid}/cash-collected", headers=h(cash), json={"collected": True}, timeout=30)
    assert r.status_code == 200 and r.json()["cashCollected"] is True and r.json()["cashCollectedBy"]["role"] == "staff"
    rep = requests.get(f"{BASE_URL}/api/reports/riders?date={DAY}&rider_id={ctx['rider']['id']}", headers=h(cash), timeout=30).json()
    assert rep["totals"]["orders"] == 1 and rep["totals"]["collected"] == rep["totals"]["total"] == 8.0 and rep["totals"]["toCollect"] == 0
    assert [o["id"] for o in rep["orders"]] == [oid]
    row = next(r for r in rep["riders"] if r["riderId"] == ctx["rider"]["id"])
    assert row["orders"] == 1 and row["collected"] == 8.0


def test_rider_rename_and_archive(ctx):
    rid = ctx["rider"]["id"]
    r = requests.put(f"{BASE_URL}/api/owner/riders/{rid}", headers=h(ctx["owner"]), json={"name": "TEST Rider Bis", "active": False}, timeout=30)
    assert r.status_code == 200 and r.json()["active"] is False
    assert rid not in [x["id"] for x in requests.get(f"{BASE_URL}/api/riders", headers=h(ctx["owner"]), timeout=30).json()]
    order = next(o for o in requests.get(f"{BASE_URL}/api/orders?date_from={DAY}&date_to={DAY}", headers=h(ctx["owner"]), timeout=30).json()
                 if o["id"] == ctx["delivery"])
    assert order["riderName"] == "TEST Rider Bis"


def test_changing_service_type_clears_rider(ctx):
    r = requests.patch(f"{BASE_URL}/api/orders/{ctx['delivery']}", headers=h(ctx["owner"]), json={"serviceType": "da_ritirare"}, timeout=30)
    assert r.status_code == 200, r.text
    assert r.json()["riderId"] is None
