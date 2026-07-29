"""
predictor.py
Author: Sachin | MediCare Project

Loads the real trained pipeline (best_model.pkl) + label encoder
(disease_encoder.pkl) and turns raw patient input into a disease prediction.

This is the corrected version of the logic that used to live inline in the
provided app.py. Two bugs found during the code audit are fixed here (see
docs/ML_Documentation.md for full detail with test evidence):

1. Categorical columns (fever/cough/fatigue/difficulty_breathing/gender/
   outcome_variable/risk_level) MUST be passed as the exact training-time
   strings ('Yes'/'No', 'male'/'female', 'Positive'/'Negative', 'Low'/
   'Medium'/'High'). The pipeline's OrdinalEncoder was fit on these strings;
   passing integers collapses every categorical feature to -1 regardless of
   the real value.
2. age_scaled/bp_scaled/chol_scaled must be real z-scores, not raw
   duplicates of age/blood_pressure/cholesterol_level.
"""
from __future__ import annotations

import logging
import os
from typing import Any

import joblib
import numpy as np
import pandas as pd

from ml.exceptions import (
    InvalidPatientInputError,
    ModelArtifactNotFoundError,
    PredictionFailedError,
)

logger = logging.getLogger(__name__)

NUMERIC_FEATURES = ["age", "blood_pressure", "cholesterol_level",
                     "age_scaled", "bp_scaled", "chol_scaled"]
CATEGORICAL_FEATURES = ["fever", "cough", "fatigue", "difficulty_breathing",
                         "gender", "outcome_variable", "risk_level"]


class DiseasePredictor:
    """Loads best_model.pkl + disease_encoder.pkl and exposes predict()."""

    MODEL_FILENAME = "best_model.pkl"
    ENCODER_FILENAME = "disease_encoder.pkl"

    def __init__(self, model_dir: str, data_dir: str, fallback_scaling_stats: dict):
        self.model = self._load_artifact(model_dir, self.MODEL_FILENAME)
        self.label_encoder = self._load_artifact(model_dir, self.ENCODER_FILENAME)
        self.scaling_stats = self._load_scaling_stats(data_dir, fallback_scaling_stats)

        logger.info(
            "Predictor ready | model=%s | classes=%d",
            type(self.model.named_steps.get("clf", self.model)).__name__,
            len(self.label_encoder.classes_),
        )

    @staticmethod
    def _load_artifact(model_dir: str, filename: str) -> Any:
        path = os.path.join(model_dir, filename)
        if not os.path.exists(path):
            raise ModelArtifactNotFoundError(
                f"Required model artifact not found: {path}. "
                "Run notebooks/03_model_training.ipynb to generate it."
            )
        return joblib.load(path)

    @staticmethod
    def _load_scaling_stats(data_dir: str, fallback: dict) -> dict:
        """Recompute z-score stats live from Cleaned_Dataset.csv so retraining
        on updated data keeps this in sync automatically. Falls back to the
        hardcoded, pre-verified constants if the CSV isn't available."""
        csv_path = os.path.join(data_dir, "Cleaned_Dataset.csv")
        try:
            df = pd.read_csv(csv_path)
            stats = {
                "age": (df["age"].mean(), df["age"].std(ddof=0)),
                "blood_pressure": (df["blood_pressure"].mean(), df["blood_pressure"].std(ddof=0)),
                "cholesterol_level": (df["cholesterol_level"].mean(), df["cholesterol_level"].std(ddof=0)),
            }
            logger.info("Scaling stats computed live from %s", csv_path)
            return stats
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "Could not read %s (%s); using hardcoded fallback scaling stats.",
                csv_path, exc,
            )
            return fallback

    def _zscore(self, value: float, key: str) -> float:
        mean, std = self.scaling_stats[key]
        if std == 0:
            return 0.0
        return (value - mean) / std

    def build_input_row(self, patient: dict[str, Any]) -> pd.DataFrame:
        """Convert a validated patient dict into the exact DataFrame shape
        the pipeline expects.

        Args:
            patient: {
                'fever': bool, 'cough': bool, 'fatigue': bool,
                'difficulty_breathing': bool, 'age': int, 'gender': str
                ('male'/'female'), 'blood_pressure': int, 'cholesterol_level': int
            }
        """
        required = ["fever", "cough", "fatigue", "difficulty_breathing",
                    "age", "gender", "blood_pressure", "cholesterol_level"]
        missing = [f for f in required if f not in patient]
        if missing:
            raise InvalidPatientInputError(f"Missing required field(s): {missing}")

        age = int(patient["age"])
        blood_pressure = int(patient["blood_pressure"])
        cholesterol = int(patient["cholesterol_level"])

        row = {
            "fever": ["Yes" if patient["fever"] else "No"],
            "cough": ["Yes" if patient["cough"] else "No"],
            "fatigue": ["Yes" if patient["fatigue"] else "No"],
            "difficulty_breathing": ["Yes" if patient["difficulty_breathing"] else "No"],
            "age": [age],
            "gender": [str(patient["gender"]).lower()],
            "blood_pressure": [blood_pressure],
            "cholesterol_level": [cholesterol],
            "age_scaled": [self._zscore(age, "age")],
            "bp_scaled": [self._zscore(blood_pressure, "blood_pressure")],
            "chol_scaled": [self._zscore(cholesterol, "cholesterol_level")],
            # KNOWN LIMITATION (inherited from the original training design,
            # documented in docs/ML_Documentation.md): these two columns are
            # part of the pipeline's required schema but aren't genuinely
            # knowable before a prediction. Neutral in-vocabulary placeholders
            # avoid collapsing to -1 in the OrdinalEncoder.
            "outcome_variable": ["Negative"],
            "risk_level": ["Low"],
        }
        return pd.DataFrame(row)[NUMERIC_FEATURES + CATEGORICAL_FEATURES]

    def predict(self, patient: dict[str, Any]) -> dict[str, Any]:
        """Predict the most likely disease for a patient.

        Returns:
            {
                'disease': str,
                'confidence': float,          # % probability of top class
                'top_5': list[{'disease': str, 'confidence': float}]
            }
        """
        input_df = self.build_input_row(patient)

        try:
            prediction = int(self.model.predict(input_df)[0])
            probabilities = self.model.predict_proba(input_df)[0]
        except Exception as exc:  # noqa: BLE001
            raise PredictionFailedError(f"Model inference failed: {exc}") from exc

        disease = self.label_encoder.classes_[prediction]
        confidence = round(float(probabilities[prediction] * 100), 2)

        top_5_idx = np.argsort(probabilities)[-5:][::-1]
        top_5 = [
            {
                "disease": self.label_encoder.classes_[idx],
                "confidence": round(float(probabilities[idx] * 100), 2),
            }
            for idx in top_5_idx
        ]

        return {"disease": str(disease), "confidence": confidence, "top_5": top_5}
