"""
recommendation.py
Author: Sachin | MediCare Project

Safe recommendation service that consumes prediction results and medicine
database information. Does not invent medicines; uses existing medicine
database.pkl data already loaded by the backend.
"""
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


class RecommendationService:
    """
    Generates healthcare recommendations based on prediction results and
    medicine database information.

    Responsibilities:
    - Consume prediction result (disease, confidence, risk level)
    - Access medicine database to look up treatment info
    - Return structured recommendation data
    - Handle unknown diseases gracefully
    - Handle empty/missing recommendation data gracefully
    - Never expose stack traces to API users
    """

    # Used when a disease has no entry in medicine_database.pkl
    DEFAULT_TREATMENT = {
        "medicines": ["Consult a doctor for specific treatment"],
        "advice": ["Schedule an appointment with a healthcare provider"],
        "dosage_instructions": [],
        "foods_to_eat": [],
        "foods_to_avoid": [],
        "recovery_time": "Consult healthcare provider",
        "when_to_see_doctor": "Schedule an appointment as soon as possible",
    }

    def __init__(self, medicine_db: dict[str, Any] | None = None):
        """
        Initialize recommendation service with medicine database.

        Args:
            medicine_db: Dict mapping disease names to treatment info.
                        If None, uses empty dict (all diseases use fallback).
        """
        self.medicine_db = medicine_db or {}

    def get_recommendation(self, prediction_result: dict[str, Any]
                           ) -> dict[str, Any]:
        """
        Generate recommendation based on prediction result.

        Args:
            prediction_result: Dict containing:
                - disease: predicted disease name (str)
                - confidence: confidence score (float)
                - risk: risk level ('low', 'medium', 'high')
                - top5: list of top 5 predictions (optional)

        Returns:
            Dict containing structured recommendation:
            {
                "disease": str,
                "confidence": float,
                "risk_level": str,
                "medicines": [str, ...],
                "advice": [str, ...],
                "dosage_instructions": [str, ...],
                "foods_to_eat": [str, ...],
                "foods_to_avoid": [str, ...],
                "recovery_time": str,
                "when_to_see_doctor": str,
                "recommendation_status": "success" or "fallback",
                "doctor_consultation_required": bool,
            }

        Raises:
            ValueError: if prediction_result is missing required fields or has
                        invalid types.
        """
        if not prediction_result:
            raise ValueError("Prediction result cannot be empty")

        try:
            disease = prediction_result.get("disease", "Unknown")
            confidence = prediction_result.get("confidence", 0.0)
            risk = prediction_result.get("risk", "low")

            if not isinstance(disease, str):
                raise ValueError(f"Disease must be string, got {type(disease)}")

            # Look up treatment in medicine database
            treatment = self.medicine_db.get(disease)
            recommendation_status = "success" if treatment else "fallback"

            if not treatment:
                logger.warning(
                    "No treatment found for disease '%s'; using fallback.", disease
                )
                treatment = self.DEFAULT_TREATMENT.copy()

            # Safely convert confidence to float
            try:
                confidence_float = float(confidence) if confidence else 0.0
            except (TypeError, ValueError):
                confidence_float = 0.0

            # Ensure all fields have safe defaults
            result = {
                "disease": disease,
                "confidence": confidence_float,
                "risk_level": str(risk).lower(),
                "medicines": self._safe_list(treatment.get("medicines")),
                "advice": self._safe_list(treatment.get("advice")),
                "dosage_instructions": self._safe_list(
                    treatment.get("dosage_instructions")
                ),
                "foods_to_eat": self._safe_list(treatment.get("foods_to_eat")),
                "foods_to_avoid": self._safe_list(treatment.get("foods_to_avoid")),
                "recovery_time": self._safe_str(treatment.get("recovery_time")),
                "when_to_see_doctor": self._safe_str(
                    treatment.get("when_to_see_doctor")
                ),
                "recommendation_status": recommendation_status,
                # Recommend doctor consultation if:
                # - Low confidence prediction (< 0.7)
                # - High risk
                # - Unknown disease (fallback)
                "doctor_consultation_required": (
                    confidence_float < 0.7 or risk == "high" or recommendation_status == "fallback"
                ),
            }

            return result

        except ValueError:
            # Re-raise ValueError for validation errors
            raise
        except Exception as exc:  # noqa: BLE001
            logger.error("Failed to generate recommendation: %s", exc)
            # Return a safe fallback response instead of exposing error
            return self._error_fallback_response()

    def get_recommendations_batch(
        self, prediction_results: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """
        Generate recommendations for multiple predictions.

        Args:
            prediction_results: List of prediction result dicts

        Returns:
            List of recommendation dicts (one per input)
        """
        if not prediction_results:
            return []

        return [self.get_recommendation(result) for result in prediction_results]

    @staticmethod
    def _safe_list(value: Any, default: list | None = None) -> list:
        """Convert value to list safely; return default if invalid."""
        if default is None:
            default = []

        if isinstance(value, list):
            return value

        if value is None:
            return default

        # Single non-list value -> wrap in list
        return [value]

    @staticmethod
    def _safe_str(value: Any, default: str = "") -> str:
        """Convert value to string safely; return default if invalid."""
        if isinstance(value, str):
            return value

        if value is None or value == "":
            return default

        try:
            return str(value)
        except Exception:  # noqa: BLE001
            return default

    @staticmethod
    def _error_fallback_response() -> dict[str, Any]:
        """Return a safe fallback response when recommendation generation fails."""
        return {
            "disease": "Unknown",
            "confidence": 0.0,
            "risk_level": "unknown",
            "medicines": ["Consult a healthcare provider"],
            "advice": ["Schedule an appointment with a healthcare provider"],
            "dosage_instructions": [],
            "foods_to_eat": [],
            "foods_to_avoid": [],
            "recovery_time": "Consult healthcare provider",
            "when_to_see_doctor": "Schedule an appointment immediately",
            "recommendation_status": "error",
            "doctor_consultation_required": True,
        }
