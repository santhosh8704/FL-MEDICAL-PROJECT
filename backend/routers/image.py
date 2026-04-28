"""
routers/image.py  —  DISABLED (not used currently)
"""

from fastapi import APIRouter, HTTPException

router = APIRouter()


@router.post("/analyze")
def analyze_image():
    raise HTTPException(
        status_code=501,
        detail="Image analysis endpoint not implemented"
    )