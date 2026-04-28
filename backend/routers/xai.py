"""
routers/xai.py — /xai/*

Standalone XAI endpoints (in case frontend wants to re-run explanations
independently of a new prediction).
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from utils.auth_utils import get_current_user
from services.xai_service import generate_gradcam, generate_lime_explanation, generate_text_explanation

router = APIRouter()


class ExplainRequest(BaseModel):
    prediction_class: str   # "Malignant" | "Benign"
    confidence: float       # 0–1


@router.post("/explain")
def explain(req: ExplainRequest, current_user: dict = Depends(get_current_user)):
    return {
        "gradcam": generate_gradcam(),
        "lime":    generate_lime_explanation(req.prediction_class),
        "text":    generate_text_explanation(req.prediction_class, req.confidence),
    }


@router.get("/gradcam")
def gradcam(current_user: dict = Depends(get_current_user)):
    return generate_gradcam()


@router.get("/lime/{prediction_class}")
def lime(prediction_class: str, current_user: dict = Depends(get_current_user)):
    return generate_lime_explanation(prediction_class)
