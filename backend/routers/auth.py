"""
routers/auth.py — /auth/login  /auth/register  /auth/me
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from models.db import USERS, HOSPITALS
from utils.auth_utils import create_token, get_current_user
import uuid, datetime

router = APIRouter()


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    password: str
    hospital_name: str
    hospital_location: str


# ── Login ──────────────────────────────────────────────────────────────────────
@router.post("/login")
def login(req: LoginRequest):
    user = USERS.get(req.username)
    if not user or user["password"] != req.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user["role"],
        "username": user["username"],
        "hospital_id": user.get("hospital_id"),
    }


# ── Register (hospital user) ───────────────────────────────────────────────────
@router.post("/register")
def register(req: RegisterRequest):
    if req.username in USERS:
        raise HTTPException(status_code=400, detail="Username already taken")

    hospital_id = f"hosp-{uuid.uuid4().hex[:8]}"
    user_id = f"u-{uuid.uuid4().hex[:6]}"

    # Create hospital record
    HOSPITALS[hospital_id] = {
        "id": hospital_id,
        "name": req.hospital_name,
        "location": req.hospital_location,
        "registered_at": datetime.datetime.utcnow().isoformat(),
        "status": "active",
        "rounds_participated": 0,
        "last_update": None,
    }

    # Create user tied to hospital
    USERS[req.username] = {
        "id": user_id,
        "username": req.username,
        "password": req.password,
        "role": "hospital",
        "hospital_id": hospital_id,
    }

    return {"message": "Registration successful", "hospital_id": hospital_id}


# ── Me ─────────────────────────────────────────────────────────────────────────
@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    return current_user
