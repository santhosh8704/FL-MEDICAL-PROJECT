"""
models/db.py — In-memory data store (replace with real DB in production).
Holds users, hospital registrations, global model weights, and round logs.
"""

from datetime import datetime
from typing import Dict, List, Any

# ── Users ──────────────────────────────────────────────────────────────────────
# password stored as plain text here for simplicity — use bcrypt in production
USERS: Dict[str, dict] = {
    "admin": {
        "id": "u-001",
        "username": "admin",
        "password": "admin123",
        "role": "admin",
        "hospital_id": None,
    }
}

# ── Hospitals ──────────────────────────────────────────────────────────────────
HOSPITALS: Dict[str, dict] = {}

# ── Global model state ─────────────────────────────────────────────────────────
# In a real system these would be numpy arrays / PyTorch state_dicts.
# We store lightweight metadata here to keep the demo self-contained.
GLOBAL_MODEL: Dict[str, Any] = {
    "round": 0,
    "accuracy": 0.0,
    "loss": 1.0,
    "weights_hash": "init",
    "participating_hospitals": [],
    "updated_at": datetime.utcnow().isoformat(),
}

# ── Round history ──────────────────────────────────────────────────────────────
ROUND_HISTORY: List[dict] = []

# ── Prediction logs ────────────────────────────────────────────────────────────
PREDICTION_LOGS: List[dict] = []
