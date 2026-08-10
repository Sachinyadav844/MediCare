"""
tests/test_recommendation.py
Author: Sachin | MediCare Project

Pytest tests for recommendation service.
Tests run without internet access and handle edge cases.
"""
from __future__ import annotations

import os
import sys

import pytest

# Add backend to path so we can import recommendation
backend_path = os.path.join(os.path.dirname(__file__), "..", "backend")
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from recommendation.recommendation import RecommendationService  # noqa: E402


class TestRecommendationServiceBasic:
    """Test basic recommendation service functionality."""

    def test_init_with_empty_medicine_db(self):
        """Initialize recommendation service with no medicine database."""
        service = RecommendationService(medicine_db=None)
        assert service.medicine_db == {}

    def test_init_with_medicine_db(self):
        """Initialize recommendation service with medicine database."""
        medicine_db = {
            "Flu": {
                "medicines": ["Oseltamivir"],
                "advice": ["Rest and hydrate"],
            }
        }
        service = RecommendationService(medicine_db=medicine_db)
        assert service.medicine_db == medicine_db


class TestRecommendationValid:
    """Test valid recommendation generation."""

    @pytest.fixture
    def service(self):
        """Create service with sample medicine database."""
        medicine_db = {
            "Flu": {
                "medicines": ["Oseltamivir", "Ibuprofen"],
                "advice": ["Rest", "Stay hydrated", "Isolate from others"],
                "dosage_instructions": ["500mg twice daily"],
                "foods_to_eat": ["Soup", "Ginger tea"],
                "foods_to_avoid": ["Spicy foods"],
                "recovery_time": "7-14 days",
                "when_to_see_doctor": "If symptoms worsen after 48 hours",
            },
            "COVID-19": {
                "medicines": ["Paracetamol"],
                "advice": ["Self-isolate", "Monitor symptoms"],
                "dosage_instructions": [],
                "foods_to_eat": [],
                "foods_to_avoid": [],
                "recovery_time": "2-3 weeks",
                "when_to_see_doctor": "Difficulty breathing or persistent chest pain",
            },
        }
        return RecommendationService(medicine_db=medicine_db)

    def test_get_recommendation_known_disease(self, service):
        """Generate recommendation for a disease in database."""
        prediction = {
            "disease": "Flu",
            "confidence": 0.95,
            "risk": "medium",
            "top5": ["Flu", "Cold", "COVID-19"],
        }

        result = service.get_recommendation(prediction)

        assert result["disease"] == "Flu"
        assert result["confidence"] == 0.95
        assert result["risk_level"] == "medium"
        assert "Oseltamivir" in result["medicines"]
        assert "Rest" in result["advice"]
        assert result["recommendation_status"] == "success"
        assert result["doctor_consultation_required"] is False

    def test_get_recommendation_high_risk(self, service):
        """High risk should set doctor_consultation_required to True."""
        prediction = {
            "disease": "Flu",
            "confidence": 0.85,
            "risk": "high",
        }

        result = service.get_recommendation(prediction)

        assert result["doctor_consultation_required"] is True

    def test_get_recommendation_low_confidence(self, service):
        """Low confidence should set doctor_consultation_required to True."""
        prediction = {
            "disease": "Flu",
            "confidence": 0.65,
            "risk": "low",
        }

        result = service.get_recommendation(prediction)

        assert result["doctor_consultation_required"] is True


class TestRecommendationUnknownDisease:
    """Test handling of unknown diseases."""

    @pytest.fixture
    def service(self):
        """Create service with limited medicine database."""
        medicine_db = {
            "Flu": {
                "medicines": ["Oseltamivir"],
                "advice": ["Rest"],
            }
        }
        return RecommendationService(medicine_db=medicine_db)

    def test_get_recommendation_unknown_disease(self, service):
        """Unknown disease should use fallback treatment."""
        prediction = {
            "disease": "Migraine",
            "confidence": 0.88,
            "risk": "low",
        }

        result = service.get_recommendation(prediction)

        assert result["disease"] == "Migraine"
        assert result["recommendation_status"] == "fallback"
        # Check fallback values
        assert "Consult a doctor" in result["medicines"][0]
        assert result["doctor_consultation_required"] is True

    def test_get_recommendation_empty_disease_name(self, service):
        """Empty disease name should use default."""
        prediction = {
            "disease": "",
            "confidence": 0.5,
            "risk": "low",
        }

        result = service.get_recommendation(prediction)

        assert result["disease"] == ""
        assert result["recommendation_status"] == "fallback"


class TestRecommendationEmptyData:
    """Test handling of empty/missing recommendation data."""

    def test_get_recommendation_empty_prediction(self):
        """Empty prediction should raise ValueError."""
        service = RecommendationService()

        with pytest.raises(ValueError, match="cannot be empty"):
            service.get_recommendation({})

    def test_get_recommendation_none_prediction(self):
        """None prediction should raise ValueError."""
        service = RecommendationService()

        with pytest.raises(ValueError, match="cannot be empty"):
            service.get_recommendation(None)

    def test_get_recommendation_missing_fields(self):
        """Prediction with missing disease field should still work."""
        service = RecommendationService()

        # If disease is missing, it should use "Unknown"
        prediction = {"confidence": 0.5}
        result = service.get_recommendation(prediction)

        assert result["disease"] == "Unknown"
        assert result["confidence"] == 0.5


class TestRecommendationMalformedInput:
    """Test handling of malformed input."""

    def test_disease_not_string(self):
        """Disease that's not a string should raise ValueError."""
        service = RecommendationService()

        prediction = {
            "disease": 123,  # integer, not string
            "confidence": 0.5,
        }

        with pytest.raises(ValueError, match="Disease must be string"):
            service.get_recommendation(prediction)

    def test_confidence_not_numeric(self):
        """Non-numeric confidence should be converted safely."""
        service = RecommendationService()

        prediction = {
            "disease": "Flu",
            "confidence": "high",  # string, not number
            "risk": "low",
        }

        result = service.get_recommendation(prediction)

        # Should safely convert to 0.0 or similar
        assert isinstance(result["confidence"], float)

    def test_missing_medicine_fields(self):
        """Medicine entry with missing optional fields should use defaults."""
        medicine_db = {
            "Flu": {
                "medicines": ["Oseltamivir"],
                # All other fields missing
            }
        }
        service = RecommendationService(medicine_db=medicine_db)

        prediction = {
            "disease": "Flu",
            "confidence": 0.9,
            "risk": "low",
        }

        result = service.get_recommendation(prediction)

        assert result["medicines"] == ["Oseltamivir"]
        assert result["advice"] == []  # Missing field should default to []
        assert result["foods_to_eat"] == []
        assert result["recovery_time"] == ""


class TestRecommendationBatch:
    """Test batch recommendation generation."""

    @pytest.fixture
    def service(self):
        """Create service with medicine database."""
        medicine_db = {
            "Flu": {
                "medicines": ["Oseltamivir"],
                "advice": ["Rest"],
            },
            "Cold": {
                "medicines": ["Vitamin C"],
                "advice": ["Gargle salt water"],
            },
        }
        return RecommendationService(medicine_db=medicine_db)

    def test_get_recommendations_batch_empty(self, service):
        """Empty batch should return empty list."""
        result = service.get_recommendations_batch([])
        assert result == []

    def test_get_recommendations_batch_multiple(self, service):
        """Batch should return recommendation for each input."""
        predictions = [
            {"disease": "Flu", "confidence": 0.9, "risk": "low"},
            {"disease": "Cold", "confidence": 0.85, "risk": "low"},
            {"disease": "Unknown", "confidence": 0.5, "risk": "low"},
        ]

        results = service.get_recommendations_batch(predictions)

        assert len(results) == 3
        assert results[0]["disease"] == "Flu"
        assert results[1]["disease"] == "Cold"
        assert results[2]["disease"] == "Unknown"
        assert results[2]["recommendation_status"] == "fallback"


class TestRecommendationFallback:
    """Test fallback behavior."""

    def test_error_fallback_response(self):
        """Error fallback should return safe defaults."""
        response = RecommendationService._error_fallback_response()

        assert response["disease"] == "Unknown"
        assert response["confidence"] == 0.0
        assert response["risk_level"] == "unknown"
        assert response["recommendation_status"] == "error"
        assert response["doctor_consultation_required"] is True
        assert "Consult" in response["medicines"][0]

    def test_safe_list_conversion(self):
        """Safe list conversion should handle various inputs."""
        service = RecommendationService()

        # List input
        assert service._safe_list(["a", "b"]) == ["a", "b"]

        # String input (wrap in list)
        assert service._safe_list("medicine") == ["medicine"]

        # None input (return default)
        assert service._safe_list(None) == []
        assert service._safe_list(None, default=["default"]) == ["default"]

        # Empty list
        assert service._safe_list([]) == []

    def test_safe_str_conversion(self):
        """Safe string conversion should handle various inputs."""
        service = RecommendationService()

        # String input
        assert service._safe_str("text") == "text"

        # None input (return default)
        assert service._safe_str(None) == ""
        assert service._safe_str(None, default="default") == "default"

        # Number (convert)
        assert service._safe_str(42) == "42"

        # Empty string
        assert service._safe_str("") == ""
