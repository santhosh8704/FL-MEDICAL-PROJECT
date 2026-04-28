"""
routers/predict.py

Contains:
1. /predict/image    → NEW image-based pneumonia model
"""

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
import random, uuid, datetime, os, io

import torch
import torch.nn as nn
import torchvision.models as models
import torchvision.transforms as T
from PIL import Image

from utils.auth_utils import get_current_user
from models.db import PREDICTION_LOGS

router = APIRouter()

# ───────────────────────────────────────────────
# 🔥 IMAGE-BASED MODEL (DenseNet-121)
# ───────────────────────────────────────────────

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

BASE_DIR   = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "saved_models", "pneumonia_model.pth")

# These are set to None initially and loaded safely on first use
_model = None
_model_load_error = None

VAL_TRANSFORM = T.Compose([
    T.Resize((224, 224)),
    T.ToTensor(),
    T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])


def _load_model():
    """Load the DenseNet-121 model once and cache it. Returns (model, error_string)."""
    global _model, _model_load_error

    # Already loaded (success or failure cached)
    if _model is not None:
        return _model, None
    if _model_load_error is not None:
        return None, _model_load_error

    if not os.path.exists(MODEL_PATH):
        _model_load_error = (
            f"Model file not found at {MODEL_PATH}. "
            "Please run training first or place pneumonia_model.pth in backend/saved_models/."
        )
        return None, _model_load_error

    try:
        print("[predict] Loading DenseNet-121 from:", MODEL_PATH)
        net = models.densenet121(weights=None)
        net.classifier = nn.Linear(net.classifier.in_features, 2)

        state = torch.load(MODEL_PATH, map_location=DEVICE)
        if isinstance(state, dict) and "model_state_dict" in state:
            net.load_state_dict(state["model_state_dict"])
        else:
            net.load_state_dict(state)

        net.to(DEVICE)
        net.eval()
        _model = net
        print("[predict] [OK] Model loaded successfully.")
        return _model, None

    except Exception as exc:
        _model_load_error = f"Failed to load model: {exc}"
        print(f"[predict] [ERROR] {_model_load_error}")
        return None, _model_load_error


# ── Attempt eager load at import so errors show in server log immediately ──
_load_model()


# ───────────────────────────────────────────────
def compute_gradcam(model, img_tensor, class_idx, device):
    """Real Grad-CAM from denseblock4."""
    _acts = {}
    _grads = {}

    h_fwd = model.features.denseblock4.register_forward_hook(
        lambda _, __, out: _acts.__setitem__("v", out.detach())
    )
    h_bwd = model.features.denseblock4.register_full_backward_hook(
        lambda _, __, grad_out: _grads.__setitem__("v", grad_out[0].detach())
    )

    try:
        import torch.nn.functional as F
        model.zero_grad()
        out = model(img_tensor)
        out[0, class_idx].backward()

        acts = _acts["v"][0]
        grads = _grads["v"][0]
        weights = grads.mean(dim=(1, 2))
        cam = (weights[:, None, None] * acts).sum(dim=0)
        cam = F.relu(cam)
        cam = cam.unsqueeze(0).unsqueeze(0)
        cam = F.interpolate(cam, size=(14, 14), mode="bilinear", align_corners=False)
        cam = cam.squeeze()
        mn, mx = cam.min(), cam.max()
        if (mx - mn).item() > 1e-8:
            cam = (cam - mn) / (mx - mn)
        return [[round(cam[r, c].item(), 4) for c in range(14)] for r in range(14)]
    except Exception:
        return [[0.0] * 14 for _ in range(14)]
    finally:
        h_fwd.remove()
        h_bwd.remove()


@router.post("/image")
async def predict_image(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Upload chest X-ray image → get pneumonia prediction.
    Returns a clear 503 if the model file is missing instead of crashing.
    """
    model, load_err = _load_model()
    if model is None:
        raise HTTPException(
            status_code=503,
            detail=f"Prediction model is not available: {load_err}"
        )

    try:
        contents = await file.read()
        img = Image.open(io.BytesIO(contents)).convert("RGB")
        img_tensor = VAL_TRANSFORM(img).unsqueeze(0).to(DEVICE)
        img_tensor.requires_grad_(True)

        # Need gradients for Grad-CAM
        model.eval()
        for param in model.parameters():
            param.requires_grad = True

        output = model(img_tensor)
        probs = torch.softmax(output, dim=1)
        pred = torch.argmax(probs, dim=1).item()

        classes = ["NORMAL", "PNEUMONIA"]
        prediction = classes[pred]
        confidence = float(probs[0][pred])

        gradcam = compute_gradcam(model, img_tensor, pred, DEVICE)

        log_entry = {
            "id": str(uuid.uuid4()),
            "user": current_user["sub"],
            "hospital_id": current_user.get("hospital_id"),
            "prediction": prediction,
            "confidence": confidence,
            "timestamp": datetime.datetime.utcnow().isoformat(),
        }
        PREDICTION_LOGS.append(log_entry)

        return {
            "prediction": prediction,
            "confidence": confidence,
            "probabilities": {"NORMAL": float(probs[0][0]), "PNEUMONIA": float(probs[0][1])},
            "gradcam": gradcam,
            "log_id": log_entry["id"]
        }

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history")
def prediction_history(current_user: dict = Depends(get_current_user)):
    hospital_id = current_user.get("hospital_id")

    if current_user["role"] == "admin":
        return {"logs": PREDICTION_LOGS}

    logs = [l for l in PREDICTION_LOGS if l.get("hospital_id") == hospital_id]
    return {"logs": logs}