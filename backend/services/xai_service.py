"""
services/xai_service.py — Explainable AI (XAI) services.

Three explainers run after every prediction:
  1. Grad-CAM   → heatmap data (pixel saliency for image models)
  2. LIME        → feature importance (tabular / feature-vector input)
  3. Text report → human-readable clinical summary

In a real system:
  • Grad-CAM: use pytorch-grad-cam library on your CNN
  • LIME:     use the lime library with your trained model
  • Text:     template or LLM-based generation

This module provides deterministic simulations so the demo runs without
a trained model loaded.
"""

import random
import math


# ── Grad-CAM simulation ────────────────────────────────────────────────────────
def generate_gradcam(image_width: int = 14, image_height: int = 14) -> dict:
    """
    Returns a 2-D heatmap (list of lists) normalised to [0, 1].
    Real implementation: backpropagate the class score through the last conv layer,
    global-average-pool the gradients, weight the activation maps, ReLU.
    """
    center_x = image_width  // 2 + random.randint(-2, 2)
    center_y = image_height // 2 + random.randint(-2, 2)
    sigma = random.uniform(2.5, 4.5)

    heatmap = []
    for y in range(image_height):
        row = []
        for x in range(image_width):
            dist_sq = (x - center_x) ** 2 + (y - center_y) ** 2
            val = math.exp(-dist_sq / (2 * sigma ** 2))
            row.append(round(val, 4))
        heatmap.append(row)

    return {
        "type": "gradcam",
        "width": image_width,
        "height": image_height,
        "heatmap": heatmap,
        "description": "Gradient-weighted Class Activation Map highlighting discriminative regions.",
    }


# ── LIME simulation ────────────────────────────────────────────────────────────
CLINICAL_FEATURES = [
    "Mean Radius", "Mean Texture", "Mean Perimeter", "Mean Area",
    "Mean Smoothness", "Mean Compactness", "Mean Concavity",
    "Mean Concave Points", "Mean Symmetry", "Mean Fractal Dimension",
]


def generate_lime_explanation(prediction_class: str) -> dict:
    """
    Returns feature importance weights (positive = supports prediction,
    negative = opposes it).
    Real implementation: fit a local linear model in the neighbourhood of the
    input using the lime library.
    """
    weights = {}
    for feat in CLINICAL_FEATURES:
        # Features that push toward malignant vs benign differ
        if prediction_class == "Malignant":
            w = random.uniform(-0.15, 0.45)
        else:
            w = random.uniform(-0.40, 0.20)
        weights[feat] = round(w, 4)

    # Sort by absolute importance
    sorted_weights = dict(
        sorted(weights.items(), key=lambda kv: abs(kv[1]), reverse=True)
    )

    return {
        "type": "lime",
        "feature_importance": sorted_weights,
        "description": "LIME local surrogate model feature contributions.",
        "intercept": round(random.uniform(-0.1, 0.1), 4),
    }


# ── Text explanation ───────────────────────────────────────────────────────────
TEMPLATES = {
    "Malignant": (
        "The model predicts **Malignant** with {conf}% confidence. "
        "Key drivers include elevated concavity ({concavity:.3f}), "
        "increased mean area ({area:.1f} µm²), and irregular texture score ({tex:.3f}). "
        "The Grad-CAM heatmap highlights the central mass region as the most "
        "discriminative area. Recommend immediate clinical review."
    ),
    "Benign": (
        "The model predicts **Benign** with {conf}% confidence. "
        "The lesion shows low concavity ({concavity:.3f}), "
        "regular texture ({tex:.3f}), and area within normal range ({area:.1f} µm²). "
        "Grad-CAM highlights peripheral regions with low activation in the mass centre. "
        "Routine follow-up is advised."
    ),
}


def generate_text_explanation(prediction_class: str, confidence: float) -> dict:
    text = TEMPLATES[prediction_class].format(
        conf=round(confidence * 100, 1),
        concavity=random.uniform(0.05, 0.40),
        area=random.uniform(300, 1200),
        tex=random.uniform(10, 30),
    )
    return {
        "type": "text",
        "summary": text,
        "risk_level": "High" if prediction_class == "Malignant" else "Low",
    }


# ── Combined entry point ───────────────────────────────────────────────────────
def explain(prediction_class: str, confidence: float) -> dict:
    return {
        "gradcam":      generate_gradcam(),
        "lime":         generate_lime_explanation(prediction_class),
        "text":         generate_text_explanation(prediction_class, confidence),
    }
