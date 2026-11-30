# Chi ha preso l'ordine: autore salvato alla creazione e riepilogo per persona nel Report
import pytest
import requests

from test_change_password import BASE_URL, EMAIL, PWD, login

DAY = "2031-01-15"  # giorno di prova lontano dai dati reali (Pizzeria Napoli)
STAFF = ("mario.sala", "Sala12345!")


def h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def tokens():
    owner = login(EMAIL, PWD).json()["access_token"]
    staff = login(*STAFF).json()["access_token"]
    requests.post(f"{BASE_URL}/api/menus", headers=h(owner), json={"date": DAY}, timeout=30)
    created = []
    yield owner, staff, created
    for oid in created:
        requests.delete(f"{BASE_URL}/api/orders/{oid}", headers=h(owner), timeout=30)


def new_order(token, created, name):
    r = requests.post(f"{BASE_URL}/api/orders?menu_date={DAY}", headers=h(token), timeout=30,
                      json={"channel": "telefono", "serviceType": "in_sede", "customerName": name})
    assert r.status_code == 200, r.text
    created.append(r.json()["id"])
    return r.json()


def test_order_records_author(tokens):
    owner, staff, created = tokens
    o1 = new_order(owner, created, "TEST_Autore Titolare")
    o2 = new_order(staff, created, "TEST_Autore Sala")
    assert o1["takenBy"]["role"] == "owner" and o1["takenBy"]["name"]
    assert o2["takenBy"] == {"id": o2["takenBy"]["id"], "name": "Mario Sala", "role": "staff"}
    listed = requests.get(f"{BASE_URL}/api/orders?date_from={DAY}&date_to={DAY}", headers=h(owner), timeout=30).json()
    assert {o["takenBy"]["role"] for o in listed if o["id"] in created} == {"owner", "staff"}


def test_by_staff_report(tokens):
    owner, staff, created = tokens
    rows = requests.get(f"{BASE_URL}/api/reports/by-staff?start_date={DAY}&end_date={DAY}", headers=h(owner), timeout=30).json()
    by_role = {r["role"]: r for r in rows if r["id"]}
    assert by_role["staff"]["name"] == "Mario Sala" and by_role["staff"]["totalOrders"] >= 1
    assert by_role["owner"]["totalOrders"] >= 1


def test_by_staff_needs_revenue(tokens):
    _, staff, _ = tokens
    r = requests.get(f"{BASE_URL}/api/reports/by-staff?start_date={DAY}&end_date={DAY}", headers=h(staff), timeout=30)
    assert r.status_code == 403
