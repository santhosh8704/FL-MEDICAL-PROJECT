"""
services/dp_service.py — Differential Privacy engine.

Implements DP-SGD gradient clipping + Gaussian noise addition.
In a real deployment, use the Opacus library (PyTorch) for proper DP training.
This module provides a pure-Python simulation that is framework-agnostic.
"""

import math
import random


def clip_gradients(gradients: list[float], max_norm: float = 1.0) -> list[float]:
    """
    Clip a gradient vector so its L2 norm ≤ max_norm.
    This bounds the sensitivity of each sample's contribution.
    """
    l2_norm = math.sqrt(sum(g ** 2 for g in gradients))
    if l2_norm > max_norm:
        scale = max_norm / (l2_norm + 1e-9)
        gradients = [g * scale for g in gradients]
    return gradients


def add_gaussian_noise(gradients: list[float], noise_multiplier: float = 1.0,
                       max_norm: float = 1.0) -> list[float]:
    """
    Add calibrated Gaussian noise N(0, σ²) where σ = noise_multiplier × max_norm.
    This is the standard DP-SGD noise mechanism.
    """
    sigma = noise_multiplier * max_norm
    noisy = [g + random.gauss(0, sigma) for g in gradients]
    return noisy


def compute_privacy_budget(
    num_rounds: int,
    noise_multiplier: float = 1.0,
    sample_rate: float = 0.01,
    delta: float = 1e-5,
) -> dict:
    """
    Rough (ε, δ)-DP budget estimate using the moments accountant approximation.
    For production use google/dp-accounting or Opacus.
    """
    # Simplified linear upper bound — real accountant gives tighter bounds
    epsilon_per_step = sample_rate * math.sqrt(2 * math.log(1.25 / delta)) / noise_multiplier
    total_epsilon = epsilon_per_step * num_rounds
    return {
        "epsilon": round(total_epsilon, 4),
        "delta": delta,
        "noise_multiplier": noise_multiplier,
        "rounds": num_rounds,
        "interpretation": (
            "Strong privacy (ε < 1)"
            if total_epsilon < 1
            else "Moderate privacy (1 ≤ ε < 5)"
            if total_epsilon < 5
            else "Weak privacy (ε ≥ 5)"
        ),
    }


def privatize_update(raw_gradients: list[float],
                     noise_multiplier: float = 1.0,
                     max_norm: float = 1.0) -> list[float]:
    """Full DP pipeline: clip → add noise."""
    clipped = clip_gradients(raw_gradients, max_norm)
    noisy   = add_gaussian_noise(clipped, noise_multiplier, max_norm)
    return noisy
