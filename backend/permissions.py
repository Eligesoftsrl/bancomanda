"""Cosa può vedere e fare un membro del team (ruolo staff). Il titolare vede tutto."""
import re
from typing import Optional

SECTIONS = ("orders", "menu", "dishes", "customers", "reports")
OWNER_PERMISSIONS = {"sections": list(SECTIONS), "revenue": True, "cashCollect": True}
STAFF_DENIED_MESSAGE = "Non hai il permesso per questa funzione. Chiedi al titolare."

OWNER_ONLY = ("/api/owner", "/api/setup")
REVENUE_PATHS = (
    "/api/reports/daily-summary", "/api/reports/range-summary", "/api/reports/daily-revenue",
    "/api/reports/hourly-revenue", "/api/reports/orders-by-day", "/api/reports/orders-export",
    "/api/reports/top-dishes", "/api/reports/by-staff",
)
# Modifiche consentite per sezione (le azioni di cucina del Report scrivono sugli ordini)
WRITE_RULES = (
    ("/api/orders", {"orders", "reports"}),
    ("/api/missed-sales", {"orders", "reports"}),
    ("/api/menus", {"menu"}),
    ("/api/dishes", {"dishes"}),
    ("/api/categories", {"dishes"}),
    ("/api/option-groups", {"dishes"}),
    ("/api/customers", {"customers"}),
)
READ_METHODS = {"GET", "HEAD", "OPTIONS"}
CASH_COLLECTED_RE = re.compile(r"^/api/orders/[^/]+/cash-collected$")
RIDER_ASSIGN_RE = re.compile(r"^/api/orders/[^/]+/rider/?$")
RIDER_REPORT = "/api/reports/riders"


def _under(path: str, prefix: str) -> bool:
    return path == prefix or path.startswith(prefix + "/")


def normalize_permissions(perms: Optional[dict]) -> dict:
    perms = perms or {}
    chosen = perms.get("sections") or []
    return {
        "sections": [s for s in SECTIONS if s in chosen],
        "revenue": bool(perms.get("revenue")),
        "cashCollect": bool(perms.get("cashCollect")),  # segna gli incassi come ritirati dalla direzione
    }


def permissions_for(user: dict) -> dict:
    return normalize_permissions(user.get("permissions")) if user.get("role") == "staff" else OWNER_PERMISSIONS


def staff_denied(method: str, path: str, perms: Optional[dict]) -> bool:
    p = normalize_permissions(perms)
    sections = set(p["sections"])
    if any(_under(path, x) for x in OWNER_ONLY):
        return True
    if _under(path, RIDER_REPORT):
        return "reports" not in sections or not (p["revenue"] or p["cashCollect"])
    if _under(path, "/api/reports"):
        return "reports" not in sections or (not p["revenue"] and any(_under(path, x) for x in REVENUE_PATHS))
    if method in READ_METHODS:
        return False
    if CASH_COLLECTED_RE.match(path):
        return not p["cashCollect"]
    if RIDER_ASSIGN_RE.match(path):  # chi prende gli ordini, non la cucina
        return "orders" not in sections
    if method == "POST" and path == "/api/customers":  # cliente nuovo creato al volo da un ordine
        return not sections & {"orders", "customers"}
    for prefix, allowed in WRITE_RULES:
        if _under(path, prefix):
            return not sections & allowed
    return False
