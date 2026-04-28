"""
main.py — FastAPI gateway
Starts the server and mounts all routers.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from routers import auth, federated, predict, xai, admin, image

# ✅ Create app
app = FastAPI(
    title="FL Medical Diagnosis API",
    version="1.0.0",
    description="Federated Learning Medical Diagnosis System with JWT Auth"
)

# ✅ Enable CORS (frontend connection)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ Add Swagger Authorization (THIS FIXES YOUR ISSUE)
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )

    # 🔥 Add Bearer Auth
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }
    }

    # 🔥 Apply globally
    openapi_schema["security"] = [{"BearerAuth": []}]

    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi

# ✅ Mount routers
app.include_router(auth.router,      prefix="/auth",      tags=["Auth"])
app.include_router(federated.router, prefix="/federated", tags=["Federated Learning"])
app.include_router(predict.router,   prefix="/predict",   tags=["Prediction"])
app.include_router(xai.router,       prefix="/xai",       tags=["XAI"])
app.include_router(admin.router,     prefix="/admin",     tags=["Admin"])
app.include_router(image.router,     prefix="/image",     tags=["Image Analysis"])


from models.db import GLOBAL_MODEL
import torch
import os
from services.fl_service import GLOBAL_MODEL_PATH, get_global_weights_hash

@app.on_event("startup")
def load_model_metadata():
    if os.path.exists(GLOBAL_MODEL_PATH):
        try:
            state = torch.load(GLOBAL_MODEL_PATH, map_location="cpu")
            if isinstance(state, dict) and "model_state_dict" in state:
                GLOBAL_MODEL["round"] = state.get("round", GLOBAL_MODEL["round"])
                GLOBAL_MODEL["accuracy"] = state.get("accuracy", GLOBAL_MODEL["accuracy"])
                GLOBAL_MODEL["loss"] = state.get("loss", GLOBAL_MODEL["loss"])
            GLOBAL_MODEL["weights_hash"] = get_global_weights_hash()
        except Exception as e:
            print(f"Error loading model metadata: {e}")

# ✅ Root endpoint
@app.get("/")
def root():
    return {"status": "FL Medical API is running"}