"""
tests/test_api.py
Author: Sachin | MediCare Project

Pytest tests for Flask API endpoints using Flask test_client.
Tests use the EXISTING API contract and do not require internet access.
"""
from __future__ import annotations

import json
import os
import sys

import pytest

# Add backend to path so we can import app
backend_path = os.path.join(os.path.dirname(__file__), "..", "backend")
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from app import create_app  # noqa: E402


@pytest.fixture
def app():
    """Create and configure a test app."""
    app = create_app()
    app.config["TESTING"] = True
    return app


@pytest.fixture
def client(app):
    """Create a test client for the app."""
    return app.test_client()


@pytest.fixture
def app_context(app):
    """Create an app context for test."""
    with app.app_context():
        yield app


class TestHealthEndpoint:
    """Test GET /health endpoint."""

    def test_health_check_success(self, client):
        """Health check should return healthy status."""
        response = client.get("/health")

        assert response.status_code == 200
        data = json.loads(response.data)
        assert data["status"] == "healthy"
        assert "model_loaded" in data
        assert "encoder_loaded" in data
        assert "medicine_db_entries" in data
        assert "message" in data

    def test_health_check_response_format(self, client):
        """Health check response should be JSON."""
        response = client.get("/health")

        assert response.content_type.startswith("application/json")
        assert response.status_code == 200


class TestModelsEndpoint:
    """Test GET /models endpoint."""

    def test_models_list_success(self, client):
        """Models endpoint should return available models."""
        response = client.get("/models")

        assert response.status_code == 200
        data = json.loads(response.data)
        assert "available_models" in data
        assert "current_model" in data
        assert "diseases_count" in data
        assert "diseases" in data

    def test_models_diseases_list_not_empty(self, client):
        """Diseases list should not be empty."""
        response = client.get("/models")

        assert response.status_code == 200
        data = json.loads(response.data)
        assert isinstance(data["diseases"], list)
        # We expect some diseases to be available
        assert len(data["diseases"]) > 0

    def test_models_response_format(self, client):
        """Models response should be JSON."""
        response = client.get("/models")

        assert response.content_type.startswith("application/json")
        assert response.status_code == 200


class TestPredictEndpointValid:
    """Test POST /predict with valid input."""

    def test_predict_valid_input(self, client):
        """Predict with valid input should return disease."""
        payload = {
            "fever": 1,
            "cough": 1,
            "fatigue": 1,
            "breathing": 0,
            "age": 45,
            "gender": 1,
            "bloodPressure": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200
        data = json.loads(response.data)
        assert data["success"] is True
        assert "disease" in data
        assert "confidence" in data
        assert "risk" in data
        assert "medicines" in data
        assert "advice" in data

    def test_predict_response_structure(self, client):
        """Predict response should have all required fields."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 30,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200
        data = json.loads(response.data)

        # Check all expected fields
        expected_fields = [
            "success",
            "disease",
            "confidence",
            "top5",
            "risk",
            "medicines",
            "advice",
            "dosage_instructions",
            "foods_to_eat",
            "foods_to_avoid",
            "recovery_time",
            "when_to_see_doctor",
            "model_used",
            "timestamp",
        ]

        for field in expected_fields:
            assert field in data, f"Missing field: {field}"

    def test_predict_options_request(self, client):
        """OPTIONS request to /predict should return 200."""
        response = client.options("/predict")
        assert response.status_code == 200

    def test_predict_different_age_values(self, client):
        """Predict should handle different age values."""
        for age in [5, 30, 60, 90]:
            payload = {
                "fever": 0,
                "cough": 0,
                "fatigue": 0,
                "breathing": 0,
                "age": age,
                "gender": 0,
                "bloodPressure": 0,
                "cholesterol": 0,
            }

            response = client.post(
                "/predict",
                data=json.dumps(payload),
                content_type="application/json",
            )

            assert response.status_code == 200


class TestPredictEndpointMissingFields:
    """Test POST /predict with missing fields."""

    def test_predict_missing_fever(self, client):
        """Predict with missing fever should return 400."""
        payload = {
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 1,
            "bloodPressure": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "error" in data
        assert "fever" in data["error"]

    def test_predict_missing_age(self, client):
        """Predict with missing age should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "gender": 1,
            "bloodPressure": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False

    def test_predict_missing_blood_pressure(self, client):
        """Predict with missing bloodPressure should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False

    def test_predict_empty_body(self, client):
        """Predict with empty body should return 400."""
        response = client.post(
            "/predict",
            data=json.dumps(None),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "error" in data


class TestPredictEndpointInvalidAge:
    """Test POST /predict with invalid age values."""

    def test_predict_age_negative(self, client):
        """Predict with negative age should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": -5,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "age" in data["error"].lower()

    def test_predict_age_over_120(self, client):
        """Predict with age > 120 should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 150,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False

    def test_predict_age_not_integer(self, client):
        """Predict with non-integer age should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": "thirty",
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False


class TestPredictEndpointInvalidScales:
    """Test POST /predict with invalid bloodPressure/cholesterol values."""

    def test_predict_blood_pressure_invalid_high(self, client):
        """Predict with bloodPressure > 2 should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 0,
            "bloodPressure": 5,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "bloodPressure" in data["error"]

    def test_predict_blood_pressure_invalid_negative(self, client):
        """Predict with negative bloodPressure should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 0,
            "bloodPressure": -1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400

    def test_predict_cholesterol_invalid_high(self, client):
        """Predict with cholesterol > 2 should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 0,
            "bloodPressure": 1,
            "cholesterol": 10,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "cholesterol" in data["error"]

    def test_predict_cholesterol_valid_values(self, client):
        """Predict with valid cholesterol values (0, 1, 2) should succeed."""
        for chol in [0, 1, 2]:
            payload = {
                "fever": 0,
                "cough": 0,
                "fatigue": 0,
                "breathing": 0,
                "age": 45,
                "gender": 0,
                "bloodPressure": 1,
                "cholesterol": chol,
            }

            response = client.post(
                "/predict",
                data=json.dumps(payload),
                content_type="application/json",
            )

            assert response.status_code == 200


class TestPredictEndpointInvalidFlags:
    """Test POST /predict with invalid symptom flags."""

    def test_predict_fever_invalid(self, client):
        """Predict with invalid fever should return 400."""
        payload = {
            "fever": 5,  # Must be 0 or 1
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 0,
            "bloodPressure": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400
        data = json.loads(response.data)
        assert data["success"] is False
        assert "fever" in data["error"]

    def test_predict_gender_invalid(self, client):
        """Predict with invalid gender should return 400."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 45,
            "gender": 2,  # Must be 0 or 1
            "bloodPressure": 1,
            "cholesterol": 1,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 400


class TestPredictEdgeCases:
    """Test edge cases for predict endpoint."""

    def test_predict_all_symptoms_present(self, client):
        """Predict with all symptoms present should return valid result."""
        payload = {
            "fever": 1,
            "cough": 1,
            "fatigue": 1,
            "breathing": 1,
            "age": 45,
            "gender": 1,
            "bloodPressure": 2,
            "cholesterol": 2,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200
        data = json.loads(response.data)
        assert data["success"] is True

    def test_predict_no_symptoms(self, client):
        """Predict with no symptoms should return valid result."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 30,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200
        data = json.loads(response.data)
        assert data["success"] is True

    def test_predict_age_zero(self, client):
        """Predict with age 0 should be valid."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 0,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200

    def test_predict_age_120(self, client):
        """Predict with age 120 (boundary) should be valid."""
        payload = {
            "fever": 0,
            "cough": 0,
            "fatigue": 0,
            "breathing": 0,
            "age": 120,
            "gender": 0,
            "bloodPressure": 0,
            "cholesterol": 0,
        }

        response = client.post(
            "/predict",
            data=json.dumps(payload),
            content_type="application/json",
        )

        assert response.status_code == 200


class TestErrorHandling:
    """Test error handling for non-existent endpoints."""

    def test_404_not_found(self, client):
        """Request to non-existent endpoint should return 404."""
        response = client.get("/nonexistent")

        assert response.status_code == 404
        data = json.loads(response.data)
        assert "error" in data

    def test_405_method_not_allowed(self, client):
        """GET request to POST-only endpoint should return 405."""
        response = client.get("/predict")

        assert response.status_code == 405
        data = json.loads(response.data)
        assert "error" in data
