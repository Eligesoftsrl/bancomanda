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
    permissions: StaffPermissions

    @field_validator("username")
    @classmethod
    def valid_username(cls, v):
        v = v.strip().lower()
        if not USERNAME_RE.match(v):
            raise ValueError("Nome utente: da 3 a 30 caratteri tra lettere minuscole, numeri, punto, trattino")
        return v


class StaffUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    permissions: Optional[StaffPermissions] = None
    disabled: Optional[bool] = None


class StaffPassword(BaseModel):
    password: str = Field(..., min_length=8, max_length=72)


def _staff_out(u: dict) -> dict:
    return {
        "id": str(u["_id"]),
        "name": u["name"],
        "username": u.get("username"),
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


@router.get("/team")
async def list_team(request: Request, user: CurrentUser = Depends(owner_only)):
    db = request.app.state.db
    docs = await db.users.find({"tenant_id": user.tenant_id, "role": "staff", "deleted_at": None}).sort("name", 1).to_list(MAX_TEAM)
    return [_staff_out(d) for d in docs]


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
        "permissions": body.permissions.model_dump(),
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
    return _staff_out(doc)


@router.put("/team/{staff_id}")
async def update_staff(staff_id: str, body: StaffUpdate, request: Request, user: CurrentUser = Depends(owner_only)):
    db = request.app.state.db
    doc = await _staff_or_404(db, user, staff_id)
    update = {"updated_at": datetime.now(timezone.utc)}
    if body.name is not None:
        update["name"] = body.name.strip()
    if body.permissions is not None:
        update["permissions"] = body.permissions.model_dump()
    if body.disabled is not None:
        update["disabled"] = body.disabled
    await db.users.update_one({"_id": doc["_id"]}, {"$set": update})
    if body.disabled:
        await _sign_out_everywhere(db, staff_id)
    invalidate_password_version(staff_id)
    return _staff_out(await db.users.find_one({"_id": doc["_id"]}))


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
