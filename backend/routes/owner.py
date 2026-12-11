"""Impostazioni del titolare: dati del locale, logo, sito/FTP e team con accessi separati."""
import re
from datetime import datetime, timezone
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field, field_validator
from pymongo.errors import DuplicateKeyError

from auth.dependencies import CurrentUser, invalidate_password_version, require_roles
from auth.jwt_handler import hash_password
from permissions import SECTIONS, normalize_permissions
from tenancy import ScopedDatabase
from routes.superadmin import (
    FtpSettingsIn, TenantSettingsIn, TenantSettingsOut, _settings_out, _tenant_or_404,
    check_ftp, remove_logo, save_logo, save_settings,
)

router = APIRouter(prefix="/owner", tags=["Titolare"])
owner_only = require_roles("tenant_admin")

STAFF_EMAIL_DOMAIN = "team.bancomanda.invalid"  # indirizzo interno, mai mostrato né usato per scrivere
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{2,29}$")
MAX_TEAM = 30


# ============ DATI DEL LOCALE ============

async def _my_tenant(request: Request, user: CurrentUser) -> dict:
    return await _tenant_or_404(request.app.state.db, user.tenant_id or "")


@router.get("/settings", response_model=TenantSettingsOut)
async def get_my_settings(request: Request, user: CurrentUser = Depends(owner_only)):
    return _settings_out(await _my_tenant(request, user))


@router.put("/settings", response_model=TenantSettingsOut)
async def update_my_settings(body: TenantSettingsIn, request: Request, user: CurrentUser = Depends(owner_only)):
    return await save_settings(request.app.state.db, await _my_tenant(request, user), body)


@router.post("/ftp-test")
async def test_my_ftp(body: FtpSettingsIn, request: Request, user: CurrentUser = Depends(owner_only)):
    return await check_ftp(await _my_tenant(request, user), body)


@router.post("/logo", response_model=TenantSettingsOut)
async def upload_my_logo(request: Request, file: UploadFile = File(...), user: CurrentUser = Depends(owner_only)):
    return await save_logo(request.app.state.db, await _my_tenant(request, user), file)


@router.delete("/logo", response_model=TenantSettingsOut)
async def delete_my_logo(request: Request, user: CurrentUser = Depends(owner_only)):
    return await remove_logo(request.app.state.db, await _my_tenant(request, user))


# ============ TEAM ============

class StaffPermissions(BaseModel):
    sections: List[str]
    revenue: bool = False
    cashCollect: bool = False

    @field_validator("sections")
    @classmethod
    def valid_sections(cls, v):
        chosen = [s for s in SECTIONS if s in v]
        if not chosen:
            raise ValueError("Scegli almeno una sezione")
        if len(chosen) != len(set(v)):
            raise ValueError("Sezione non valida")
        return chosen


class StaffCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    username: str = Field(..., max_length=30)
    password: str = Field(..., min_length=8, max_length=72)
    profile_id: Optional[str] = None  # con un profilo i permessi sono quelli del profilo
    permissions: Optional[StaffPermissions] = None

    @field_validator("username")
    @classmethod
    def valid_username(cls, v):
        v = v.strip().lower()
        if not USERNAME_RE.match(v):
            raise ValueError("Nome utente: da 3 a 30 caratteri tra lettere minuscole, numeri, punto, trattino")
        return v


class StaffUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    profile_id: Optional[str] = None  # "" = personalizzato
    permissions: Optional[StaffPermissions] = None
    disabled: Optional[bool] = None


class StaffPassword(BaseModel):
    password: str = Field(..., min_length=8, max_length=72)


def _staff_out(u: dict, profile_names: Optional[dict] = None) -> dict:
    return {
        "id": str(u["_id"]),
        "name": u["name"],
        "username": u.get("username"),
        "profile_id": u.get("profile_id"),
        "profile_name": (profile_names or {}).get(u.get("profile_id")),
        "permissions": normalize_permissions(u.get("permissions")),
        "disabled": bool(u.get("disabled")),
        "last_login": u.get("last_login"),
        "created_at": u.get("created_at"),
    }


async def _staff_or_404(db, user: CurrentUser, staff_id: str) -> dict:
    doc = await db.users.find_one({
        "_id": ObjectId(staff_id), "tenant_id": user.tenant_id, "role": "staff", "deleted_at": None,
    }) if ObjectId.is_valid(staff_id) else None
    if not doc:
        raise HTTPException(status_code=404, detail="Persona del team non trovata")
    return doc


async def _sign_out_everywhere(db, staff_id: str):
    await db.refresh_tokens.update_many({"user_id": staff_id, "revoked": False}, {"$set": {"revoked": True}})
    invalidate_password_version(staff_id)


async def _profile_names(request: Request) -> dict:
    sdb = ScopedDatabase(request.app.state.db)
    return {str(p["_id"]): p["name"] async for p in sdb.team_profiles.find({"deleted_at": None}, {"name": 1})}


async def _resolve_permissions(request: Request, profile_id: Optional[str], perms: Optional[StaffPermissions]) -> dict:
    """Permessi di chi ha un profilo = quelli del profilo; senza profilo servono i permessi scelti a mano"""
    if profile_id:
        prof = await ScopedDatabase(request.app.state.db).team_profiles.find_one(
            {"_id": ObjectId(profile_id), "deleted_at": None}) if ObjectId.is_valid(profile_id) else None
        if not prof:
            raise HTTPException(status_code=404, detail="Profilo non trovato")
        return normalize_permissions(prof["permissions"])
    if perms is None:
        raise HTTPException(status_code=422, detail="Scegli un profilo o le sezioni da mostrare")
    return perms.model_dump()


@router.get("/team")
async def list_team(request: Request, user: CurrentUser = Depends(owner_only)):
    db = request.app.state.db
    docs = await db.users.find({"tenant_id": user.tenant_id, "role": "staff", "deleted_at": None}).sort("name", 1).to_list(MAX_TEAM)
    names = await _profile_names(request)
    return [_staff_out(d, names) for d in docs]


@router.post("/team", status_code=201)
async def create_staff(body: StaffCreate, request: Request, user: CurrentUser = Depends(owner_only)):
    db = request.app.state.db
    if await db.users.count_documents({"tenant_id": user.tenant_id, "role": "staff", "deleted_at": None}) >= MAX_TEAM:
        raise HTTPException(status_code=400, detail=f"Puoi avere al massimo {MAX_TEAM} persone nel team")
    email = f"{body.username}@{STAFF_EMAIL_DOMAIN}"
    if await db.users.find_one({"$or": [{"username": body.username}, {"email": email}]}):
        raise HTTPException(status_code=409, detail="Nome utente già usato: scegline un altro")
    now = datetime.now(timezone.utc)
    doc = {
        "email": email,
        "username": body.username,
        "name": body.name.strip(),
        "password_hash": hash_password(body.password),
        "password_version": 0,
        "role": "staff",
        "tenant_id": user.tenant_id,
        "profile_id": body.profile_id or None,
        "permissions": await _resolve_permissions(request, body.profile_id, body.permissions),
        "disabled": False,
        "deleted_at": None,
        "created_at": now,
        "created_by": user.id,
        "last_login": None,
    }
    try:
        result = await db.users.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Nome utente già usato: scegline un altro")
    doc["_id"] = result.inserted_id
    return _staff_out(doc, await _profile_names(request))


@router.put("/team/{staff_id}")
async def update_staff(staff_id: str, body: StaffUpdate, request: Request, user: CurrentUser = Depends(owner_only)):
    db = request.app.state.db
    doc = await _staff_or_404(db, user, staff_id)
    update = {"updated_at": datetime.now(timezone.utc)}
    if body.name is not None:
        update["name"] = body.name.strip()
    if body.profile_id is not None or body.permissions is not None:
        profile_id = body.profile_id if body.profile_id is not None else doc.get("profile_id")
        if body.profile_id is None and body.permissions is not None:
            profile_id = None  # permessi scelti a mano: diventa "personalizzato"
        update["profile_id"] = profile_id or None
        update["permissions"] = await _resolve_permissions(request, profile_id, body.permissions)
    if body.disabled is not None:
        update["disabled"] = body.disabled
    await db.users.update_one({"_id": doc["_id"]}, {"$set": update})
    if body.disabled:
        await _sign_out_everywhere(db, staff_id)
    invalidate_password_version(staff_id)
    return _staff_out(await db.users.find_one({"_id": doc["_id"]}), await _profile_names(request))


@router.post("/team/{staff_id}/password")
async def reset_staff_password(staff_id: str, body: StaffPassword, request: Request, user: CurrentUser = Depends(owner_only)):
    """Nuova password scelta dal titolare: la persona viene scollegata da tutti i dispositivi."""
    db = request.app.state.db
    doc = await _staff_or_404(db, user, staff_id)
    await db.users.update_one({"_id": doc["_id"]}, {
        "$set": {"password_hash": hash_password(body.password), "password_changed_at": datetime.now(timezone.utc)},
        "$inc": {"password_version": 1},
    })
    await _sign_out_everywhere(db, staff_id)
    return {"ok": True}


@router.delete("/team/{staff_id}")
async def remove_staff(staff_id: str, request: Request, user: CurrentUser = Depends(owner_only)):
    """Toglie l'accesso (il profilo resta archiviato) e libera il nome utente."""
    db = request.app.state.db
    doc = await _staff_or_404(db, user, staff_id)
    await db.users.update_one({"_id": doc["_id"]}, {
        "$set": {
            "disabled": True,
            "deleted_at": datetime.now(timezone.utc),
            "former_username": doc.get("username"),
            "email": f"removed-{staff_id}@{STAFF_EMAIL_DOMAIN}",
        },
        "$unset": {"username": ""},
    })
    await _sign_out_everywhere(db, staff_id)
    return {"ok": True}


# ============ PROFILI (es. Banconista, Cucina, Banco) ============

PRESET_PROFILES = (
    ("Banconista", {"sections": ["orders", "customers", "reports"], "revenue": False, "cashCollect": False}),
    ("Banco", {"sections": ["orders", "menu"], "revenue": False, "cashCollect": False}),
    ("Cucina", {"sections": ["reports"], "revenue": False, "cashCollect": False}),
)


class ProfileIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=40)
    permissions: StaffPermissions


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=40)
    permissions: Optional[StaffPermissions] = None


def _profile_out(p: dict, members: int) -> dict:
    return {"id": str(p["_id"]), "name": p["name"], "permissions": normalize_permissions(p["permissions"]), "members": members}


async def _seed_profiles(request: Request, user: CurrentUser):
    """Profili pronti creati una sola volta per locale (poi il titolare li cambia o li toglie)"""
    raw = request.app.state.db
    tenant_oid = ObjectId(user.tenant_id) if ObjectId.is_valid(user.tenant_id or "") else None
    claimed = await raw.tenants.update_one({"_id": tenant_oid, "profiles_seeded": {"$ne": True}}, {"$set": {"profiles_seeded": True}})
    if claimed.modified_count != 1:
        return
    sdb = ScopedDatabase(raw)
    now = datetime.now(timezone.utc)
    for name, perms in PRESET_PROFILES:
        await sdb.team_profiles.insert_one({"name": name, "permissions": perms, "preset": True, "deleted_at": None, "created_at": now})


async def _profile_or_404(request: Request, profile_id: str) -> dict:
    prof = await ScopedDatabase(request.app.state.db).team_profiles.find_one(
        {"_id": ObjectId(profile_id), "deleted_at": None}) if ObjectId.is_valid(profile_id) else None
    if not prof:
        raise HTTPException(status_code=404, detail="Profilo non trovato")
    return prof


async def _name_taken(request: Request, name: str, exclude=None) -> bool:
    query = {"deleted_at": None, "name": {"$regex": f"^{re.escape(name.strip())}$", "$options": "i"}}
    if exclude:
        query["_id"] = {"$ne": exclude}
    return bool(await ScopedDatabase(request.app.state.db).team_profiles.find_one(query))


async def _members_by_profile(request: Request, user: CurrentUser) -> dict:
    counts: dict = {}
    async for u in request.app.state.db.users.find({"tenant_id": user.tenant_id, "role": "staff", "deleted_at": None}, {"profile_id": 1}):
        if u.get("profile_id"):
            counts[u["profile_id"]] = counts.get(u["profile_id"], 0) + 1
    return counts


@router.get("/profiles")
async def list_profiles(request: Request, user: CurrentUser = Depends(owner_only)):
    await _seed_profiles(request, user)
    counts = await _members_by_profile(request, user)
    sdb = ScopedDatabase(request.app.state.db)
    return [_profile_out(p, counts.get(str(p["_id"]), 0)) async for p in sdb.team_profiles.find({"deleted_at": None}).sort("name", 1)]


@router.post("/profiles", status_code=201)
async def create_profile(body: ProfileIn, request: Request, user: CurrentUser = Depends(owner_only)):
    if await _name_taken(request, body.name):
        raise HTTPException(status_code=409, detail="Esiste già un profilo con questo nome")
    doc = {"name": body.name.strip(), "permissions": body.permissions.model_dump(), "preset": False,
           "deleted_at": None, "created_at": datetime.now(timezone.utc)}
    result = await ScopedDatabase(request.app.state.db).team_profiles.insert_one(doc)
    doc["_id"] = result.inserted_id
    return _profile_out(doc, 0)


@router.put("/profiles/{profile_id}")
async def update_profile(profile_id: str, body: ProfileUpdate, request: Request, user: CurrentUser = Depends(owner_only)):
    """Cambiare un profilo cambia subito cosa vedono tutte le persone che lo hanno"""
    prof = await _profile_or_404(request, profile_id)
    update = {"updated_at": datetime.now(timezone.utc)}
    if body.name is not None:
        if await _name_taken(request, body.name, prof["_id"]):
            raise HTTPException(status_code=409, detail="Esiste già un profilo con questo nome")
        update["name"] = body.name.strip()
    if body.permissions is not None:
        update["permissions"] = body.permissions.model_dump()
    await ScopedDatabase(request.app.state.db).team_profiles.update_one({"_id": prof["_id"]}, {"$set": update})
    if body.permissions is not None:
        users = request.app.state.db.users
        member_filter = {"tenant_id": user.tenant_id, "role": "staff", "profile_id": profile_id, "deleted_at": None}
        await users.update_many(member_filter, {"$set": {"permissions": update["permissions"]}})
        async for u in users.find(member_filter, {"_id": 1}):
            invalidate_password_version(str(u["_id"]))
    counts = await _members_by_profile(request, user)
    return _profile_out(await _profile_or_404(request, profile_id), counts.get(profile_id, 0))


@router.delete("/profiles/{profile_id}")
async def remove_profile(profile_id: str, request: Request, user: CurrentUser = Depends(owner_only)):
    """Archivia il profilo: chi lo aveva tiene gli stessi permessi come "personalizzato" """
    prof = await _profile_or_404(request, profile_id)
    await ScopedDatabase(request.app.state.db).team_profiles.update_one(
        {"_id": prof["_id"]}, {"$set": {"deleted_at": datetime.now(timezone.utc)}})
    await request.app.state.db.users.update_many(
        {"tenant_id": user.tenant_id, "role": "staff", "profile_id": profile_id}, {"$set": {"profile_id": None}})
    return {"ok": True}


# ============ RIDER (solo elenco di nomi, senza accesso) ============

class RiderIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)
    phone: str = Field("", max_length=30)


class RiderUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=60)
    phone: Optional[str] = Field(None, max_length=30)
    active: Optional[bool] = None


def _rider_out(r: dict) -> dict:
    return {"id": str(r["_id"]), "name": r["name"], "phone": r.get("phone", ""), "active": bool(r.get("active"))}


@router.get("/riders")
async def list_all_riders(request: Request, user: CurrentUser = Depends(owner_only)):
    sdb = ScopedDatabase(request.app.state.db)
    return [_rider_out(r) async for r in sdb.riders.find({}).sort([("active", -1), ("name", 1)])]


@router.post("/riders", status_code=201)
async def create_rider(body: RiderIn, request: Request, user: CurrentUser = Depends(owner_only)):
    doc = {"name": body.name.strip(), "phone": body.phone.strip(), "active": True, "created_at": datetime.now(timezone.utc)}
    result = await ScopedDatabase(request.app.state.db).riders.insert_one(doc)
    doc["_id"] = result.inserted_id
    return _rider_out(doc)


@router.put("/riders/{rider_id}")
async def update_rider(rider_id: str, body: RiderUpdate, request: Request, user: CurrentUser = Depends(owner_only)):
    """Un rider non più attivo sparisce dalla scelta, ma resta sugli ordini già assegnati"""
    sdb = ScopedDatabase(request.app.state.db)
    rider = await sdb.riders.find_one({"_id": ObjectId(rider_id)}) if ObjectId.is_valid(rider_id) else None
    if not rider:
        raise HTTPException(status_code=404, detail="Rider non trovato")
    update = {k: (v.strip() if isinstance(v, str) else v) for k, v in body.model_dump().items() if v is not None}
    if update:
        await sdb.riders.update_one({"_id": rider["_id"]}, {"$set": update})
    if "name" in update:  # il nome nuovo compare anche sugli ordini già assegnati
        await sdb.orders.update_many({"riderId": rider_id}, {"$set": {"riderName": update["name"]}})
    return _rider_out(await sdb.riders.find_one({"_id": rider["_id"]}))
