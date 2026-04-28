"""
routers/admin.py — /admin/*

Admin-only endpoints for system oversight:
  GET  /admin/hospitals   → list all registered hospitals
  GET  /admin/rounds      → full training round history
  GET  /admin/stats       → dashboard summary stats
  DELETE /admin/hospitals/{id} → deactivate a hospital
"""

from fastapi import APIRouter, Depends, HTTPException
from utils.auth_utils import get_current_user
from models.db import HOSPITALS, ROUND_HISTORY, PREDICTION_LOGS, GLOBAL_MODEL

router = APIRouter()


def _require_admin(user: dict):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")


@router.get("/hospitals")
def list_hospitals(current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    return {"hospitals": list(HOSPITALS.values()), "total": len(HOSPITALS)}


@router.delete("/hospitals/{hospital_id}")
def deactivate_hospital(hospital_id: str, current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    if hospital_id not in HOSPITALS:
        raise HTTPException(status_code=404, detail="Hospital not found")
    HOSPITALS[hospital_id]["status"] = "inactive"
    return {"message": f"Hospital {hospital_id} deactivated"}


@router.get("/rounds")
def round_history(current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    return {"rounds": ROUND_HISTORY, "total_rounds": len(ROUND_HISTORY)}


@router.get("/stats")
def dashboard_stats(current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    return {
        "global_model": GLOBAL_MODEL,
        "total_hospitals": len(HOSPITALS),
        "active_hospitals": sum(1 for h in HOSPITALS.values() if h["status"] == "active"),
        "total_predictions": len(PREDICTION_LOGS),
        "total_rounds": len(ROUND_HISTORY),
        "latest_accuracy": GLOBAL_MODEL["accuracy"],
        "latest_loss": GLOBAL_MODEL["loss"],
    }
