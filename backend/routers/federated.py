"""
routers/federated.py — /federated/*

Hospital clients use these endpoints to:
  • GET  /federated/model              → download current global model metadata
  • POST /federated/upload             → upload a DP-protected gradient update
  • POST /federated/submit_local_model → compute real deltas from locally trained model & submit
  • POST /federated/aggregate (admin)  → trigger FedAvg aggregation
  • GET  /federated/status             → view pending participants
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List
import os, math

from utils.auth_utils import get_current_user
from services.dp_service import privatize_update, compute_privacy_budget
from services.fl_service import submit_update, run_aggregation, get_pending_hospitals, GLOBAL_MODEL_PATH
from models.db import GLOBAL_MODEL, ROUND_HISTORY, HOSPITALS

router = APIRouter()

# Paths
BASE_DIR        = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_MODEL_PATH = os.path.join(BASE_DIR, "saved_models", "pneumonia_model.pth")


# ── Download global model ──────────────────────────────────────────────────────
@router.get("/model")
def get_model(include_weights: bool = False, current_user: dict = Depends(get_current_user)):
    response = {
        "global_model": GLOBAL_MODEL,
        "privacy_budget": compute_privacy_budget(
            num_rounds=GLOBAL_MODEL["round"] or 1
        ),
    }
    if include_weights:
        from services.fl_service import get_global_weights_flat
        response["weights_flat"] = get_global_weights_flat()
    return response


# ── Upload local update ────────────────────────────────────────────────────────
class GradientUpload(BaseModel):
    weight_deltas: List[float]
    num_samples: int
    noise_multiplier: float = 1.0
    max_norm: float = 1.0


@router.post("/upload")
def upload_update(
    req: GradientUpload,
    current_user: dict = Depends(get_current_user),
):
    hospital_id = current_user.get("hospital_id")
    if not hospital_id:
        raise HTTPException(status_code=403, detail="Only hospital users can upload updates")

    # Apply differential privacy on the server side (belt & suspenders)
    private_deltas = privatize_update(req.weight_deltas, req.noise_multiplier, req.max_norm)

    result = submit_update(
        hospital_id=hospital_id,
        weight_deltas=private_deltas,
        num_samples=req.num_samples,
        round_number=GLOBAL_MODEL["round"],
    )

    # Update hospital participation counter
    if hospital_id in HOSPITALS:
        HOSPITALS[hospital_id]["rounds_participated"] += 1
        import datetime
        HOSPITALS[hospital_id]["last_update"] = datetime.datetime.utcnow().isoformat()

    return result


# ── Trigger aggregation (admin only) ──────────────────────────────────────────
@router.post("/aggregate")
def aggregate(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")

    updated = run_aggregation(GLOBAL_MODEL, ROUND_HISTORY)
    if "error" in updated:
        raise HTTPException(status_code=400, detail=updated["error"])

    # Mutate in-place (shared dict)
    GLOBAL_MODEL.update(updated)
    return {"message": "Aggregation complete", "global_model": GLOBAL_MODEL}


# ── Status ─────────────────────────────────────────────────────────────────────
@router.get("/status")
def status(current_user: dict = Depends(get_current_user)):
    return {
        "current_round": GLOBAL_MODEL["round"],
        "pending_hospitals": get_pending_hospitals(),
        "total_hospitals": len(HOSPITALS),
    }


# ── Check if local trained model exists ────────────────────────────────────────
@router.get("/local_model_status")
def local_model_status(current_user: dict = Depends(get_current_user)):
    """
    Returns whether the hospital has a locally trained model ready to submit.
    The local model is: saved_models/pneumonia_model.pth
    """
    exists = os.path.exists(LOCAL_MODEL_PATH)
    info = {}
    if exists:
        size_mb = round(os.path.getsize(LOCAL_MODEL_PATH) / (1024 * 1024), 2)
        modified = os.path.getmtime(LOCAL_MODEL_PATH)
        import datetime
        info = {
            "file": "pneumonia_model.pth",
            "size_mb": size_mb,
            "last_modified": datetime.datetime.fromtimestamp(modified).isoformat(),
        }
    return {"local_model_ready": exists, "model_info": info}


# ── Submit real gradients from locally trained model ───────────────────────────
@router.post("/submit_local_model")
def submit_local_model(
    current_user: dict = Depends(get_current_user),
):
    """
    Computes REAL weight deltas between:
      - pneumonia_model.pth  (locally trained by hospital)
      - densenet_global.pth  (current global FL model)

    Applies Differential Privacy (clip + noise) and submits the update.
    No random values — all gradients come from actual training.
    """
    hospital_id = current_user.get("hospital_id")
    if not hospital_id:
        raise HTTPException(status_code=403, detail="Only hospital users can submit updates")

    # ── Check files exist ──────────────────────────────────────────────────────
    if not os.path.exists(LOCAL_MODEL_PATH):
        raise HTTPException(
            status_code=404,
            detail="Local trained model not found. Please run train.py first to train locally."
        )
    if not os.path.exists(GLOBAL_MODEL_PATH):
        raise HTTPException(
            status_code=404,
            detail="Global model not found on server."
        )

    # ── Load both models ───────────────────────────────────────────────────────
    try:
        import torch
        import torch.nn as nn
        import torchvision.models as tv_models

        def load_model(path):
            model = tv_models.densenet121(weights=None)
            model.classifier = nn.Linear(model.classifier.in_features, 2)
            state = torch.load(path, map_location="cpu", weights_only=False)
            if isinstance(state, dict) and "model_state_dict" in state:
                model.load_state_dict(state["model_state_dict"])
            else:
                model.load_state_dict(state)
            return model

        local_model  = load_model(LOCAL_MODEL_PATH)
        global_model = load_model(GLOBAL_MODEL_PATH)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load models: {str(e)}")

    # ── Compute real weight deltas: Δw = local_w - global_w ───────────────────
    local_params  = list(local_model.parameters())
    global_params = list(global_model.parameters())

    if len(local_params) != len(global_params):
        raise HTTPException(status_code=500, detail="Model architecture mismatch between local and global models")

    weight_deltas = []
    num_samples = 0
    with torch.no_grad():
        for lp, gp in zip(local_params, global_params):
            delta = (lp.data - gp.data).view(-1).tolist()
            weight_deltas.extend(delta)
            num_samples += lp.numel()

    # Compute delta L2 norm (for reporting)
    delta_norm = math.sqrt(sum(d ** 2 for d in weight_deltas[:1000]))  # sample norm

    # ── Apply Differential Privacy ─────────────────────────────────────────────
    private_deltas = privatize_update(weight_deltas, noise_multiplier=1.0, max_norm=1.0)

    # ── Submit to FL server ────────────────────────────────────────────────────
    result = submit_update(
        hospital_id=hospital_id,
        weight_deltas=private_deltas,
        num_samples=num_samples,
        round_number=GLOBAL_MODEL["round"],
    )

    # Update hospital record
    if hospital_id in HOSPITALS:
        HOSPITALS[hospital_id]["rounds_participated"] += 1
        import datetime
        HOSPITALS[hospital_id]["last_update"] = datetime.datetime.utcnow().isoformat()

    return {
        **result,
        "source": "local_trained_model",
        "num_params": len(weight_deltas),
        "delta_norm": round(delta_norm, 6),
        "message": f"✅ Real gradients submitted from locally trained model. {result.get('participants_so_far', 1)} hospital(s) this round.",
    }
