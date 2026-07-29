"""
prediction_controller.py
Author: Sachin | MediCare Project

Orchestrates: patient input -> ML prediction -> medicine/advice lookup ->
combined response payload for the /predict route.

Unlike the earlier generic-schema draft, no separate recommendation_controller
module is needed here -- medicine_database.pkl is already a ready-to-use
{disease: {medicines, advice, ...}} dict, so the lookup is a plain
dictionary access with a documented fallback (see FALLBACK_TREATMENT below).
"""
from __future__ import annotations

import logging
from typing import Any

from ml.exceptions import MediCareMLError
from ml.model_loader import get_medicine_db, get_predictor

logger = logging.getLogger(__name__)

# Used when a predicted disease has no entry in medicine_database.pkl.
# Confirmed gap (see docs/ML_Documentation.md): the model can predict
# Migraine, Osteoporosis, and Other, but none of them have curated
# medicine/advice content in medicine_database.pkl today.
FALLBACK_TREATMENT = {
    "medicines": ["Consult a doctor for specific treatment"],
    "advice": ["Schedule an appointment with a healthcare provider"],
}


def _compute_risk_level(patient: dict[str, Any]) -> str:
    """Computed from the RAW request inputs, independent of the model --
    reflects this specific patient's presentation rather than a training-time
    feature. (Matches the logic in the original provided app.py.)"""
    symptom_count = sum([
        int(patient.get("fever", 0)),
        int(patient.get("cough", 0)),
        int(patient.get("fatigue", 0)),
        int(patient.get("breathing", 0)),
    ])
    age = int(patient.get("age", 30))
    blood_pressure = int(patient.get("bloodPressure", 1))

    if symptom_count >= 3 and (age > 60 or blood_pressure == 2):
        return "high"
    elif symptom_count >= 2:
        return "medium"
    return "low"


def predict_disease(patient: dict[str, Any], model_dir: str, data_dir: str,
                     fallback_scaling_stats: dict) -> dict[str, Any]:
    """Core prediction + treatment lookup used by predict_routes.py.

    Args:
        patient: raw request dict, e.g. {'fever': 1, 'cough': 0, 'fatigue': 1,
            'breathing': 0, 'age': 45, 'gender': 1, 'bloodPressure': 1,
            'cholesterol': 1}
    """
    predictor = get_predictor(
        model_dir=model_dir, data_dir=data_dir, fallback_scaling_stats=fallback_scaling_stats
    )
    medicine_db = get_medicine_db(model_dir=model_dir)

    predictor_input = {
        "fever": bool(int(patient.get("fever", 0))),
        "cough": bool(int(patient.get("cough", 0))),
        "fatigue": bool(int(patient.get("fatigue", 0))),
        "difficulty_breathing": bool(int(patient.get("breathing", 0))),
        "age": int(patient.get("age", 30)),
        "gender": "male" if int(patient.get("gender", 0)) == 1 else "female",
        "blood_pressure": int(patient.get("bloodPressure", 1)),
        "cholesterol_level": int(patient.get("cholesterol", 1)),
    }

    try:
        result = predictor.predict(predictor_input)
    except MediCareMLError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise MediCareMLError(f"Unexpected prediction failure: {exc}") from exc

    disease = result["disease"]
    treatment = medicine_db.get(disease, FALLBACK_TREATMENT)
    risk_level = _compute_risk_level(patient)

    return {
        "disease": disease,
        "confidence": result["confidence"],
        "top5": result["top_5"],
        "risk": risk_level,
        "medicines": treatment.get("medicines", []),
        "advice": treatment.get("advice", []),
        "dosage_instructions": treatment.get("dosage_instructions", []),
        "foods_to_eat": treatment.get("foods_to_eat", []),
        "foods_to_avoid": treatment.get("foods_to_avoid", []),
        "recovery_time": treatment.get("recovery_time", ""),
        "when_to_see_doctor": treatment.get("when_to_see_doctor", ""),
    }
