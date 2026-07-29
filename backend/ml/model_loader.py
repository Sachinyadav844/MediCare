"""
model_loader.py
Author: Sachin | MediCare Project

Singleton accessor so best_model.pkl / disease_encoder.pkl are loaded once
at process startup, not on every request.
"""
from __future__ import annotations

import logging
import os
import pickle

from ml.predictor import DiseasePredictor

logger = logging.getLogger(__name__)

_predictor_instance: DiseasePredictor | None = None
_medicine_db_instance: dict | None = None


def get_predictor(model_dir: str, data_dir: str, fallback_scaling_stats: dict) -> DiseasePredictor:
    global _predictor_instance
    if _predictor_instance is None:
        logger.info("Loading DiseasePredictor from %s", model_dir)
        _predictor_instance = DiseasePredictor(
            model_dir=model_dir, data_dir=data_dir, fallback_scaling_stats=fallback_scaling_stats
        )
    return _predictor_instance


def get_medicine_db(model_dir: str, filename: str = "medicine_database.pkl") -> dict:
    """Loads medicine_database.pkl once. Returns an empty dict (not an error)
    if the file is missing, so /predict still works with a generic fallback
    message rather than a 503."""
    global _medicine_db_instance
    if _medicine_db_instance is None:
        path = os.path.join(model_dir, filename)
        try:
            with open(path, "rb") as f:
                _medicine_db_instance = pickle.load(f)
            logger.info("Loaded medicine database (%d diseases) from %s",
                        len(_medicine_db_instance), path)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Could not load %s (%s); using empty medicine DB.", path, exc)
            _medicine_db_instance = {}
    return _medicine_db_instance


def reset() -> None:
    """Clear cached singletons — useful in tests."""
    global _predictor_instance, _medicine_db_instance
    _predictor_instance = None
    _medicine_db_instance = None
