"""
predict_routes.py
Author: Sachin | MediCare Project
"""
from __future__ import annotations

import logging

import pandas as pd
from flask import Blueprint, current_app, jsonify, request

from controllers.prediction_controller import predict_disease
from ml.exceptions import InvalidPatientInputError, ModelArtifactNotFoundError, PredictionFailedError
from ml.model_loader import get_medicine_db, get_predictor
from utils.validators import validate_patient_input

logger = logging.getLogger(__name__)

predict_bp = Blueprint("predict", __name__)


@predict_bp.route("/health", methods=["GET"])
def health_check():
    try:
        predictor = get_predictor(
            model_dir=current_app.config["MODEL_DIR"],
            data_dir=current_app.config["DATA_DIR"],
            fallback_scaling_stats=current_app.config["FALLBACK_SCALING_STATS"],
        )
        medicine_db = get_medicine_db(model_dir=current_app.config["MODEL_DIR"])
        return jsonify({
            "status": "healthy",
            "model_loaded": predictor is not None,
            "encoder_loaded": predictor.label_encoder is not None,
            "medicine_db_entries": len(medicine_db),
            "message": "Backend is running!",
        })
    except Exception as exc:  # noqa: BLE001
        return jsonify({"status": "unhealthy", "error": str(exc)}), 503


@predict_bp.route("/models", methods=["GET"])
def list_models():
    try:
        predictor = get_predictor(
            model_dir=current_app.config["MODEL_DIR"],
            data_dir=current_app.config["DATA_DIR"],
            fallback_scaling_stats=current_app.config["FALLBACK_SCALING_STATS"],
        )
        return jsonify({
            "available_models": ["rf"],
            "current_model": "best_model",
            "diseases_count": len(predictor.label_encoder.classes_),
            "diseases": list(predictor.label_encoder.classes_),
        })
    except Exception as exc:  # noqa: BLE001
        return jsonify({"error": str(exc)}), 503


@predict_bp.route("/predict", methods=["POST", "OPTIONS"])
def predict():
    """
    POST /predict
    Body: {"fever":1,"cough":1,"fatigue":0,"breathing":0,"age":45,
           "gender":1,"bloodPressure":1,"cholesterol":1}
    """
    if request.method == "OPTIONS":
        return jsonify({"status": "ok"}), 200

    data = request.get_json(silent=True)

    error = validate_patient_input(data)
    if error:
        return jsonify({"success": False, "error": error}), 400

    try:
        result = predict_disease(
            patient=data,
            model_dir=current_app.config["MODEL_DIR"],
            data_dir=current_app.config["DATA_DIR"],
            fallback_scaling_stats=current_app.config["FALLBACK_SCALING_STATS"],
        )
        result["success"] = True
        result["model_used"] = data.get("model", "rf")
        result["timestamp"] = pd.Timestamp.now().isoformat()
        return jsonify(result), 200

    except InvalidPatientInputError as exc:
        return jsonify({"success": False, "error": str(exc)}), 400

    except ModelArtifactNotFoundError as exc:
        logger.error("Model unavailable: %s", exc)
        return jsonify({
            "success": False,
            "error": "Model not loaded",
            "message": "ML model files not found. Please ensure .pkl files are in the correct location.",
        }), 503

    except PredictionFailedError as exc:
        logger.error("Prediction failed: %s", exc)
        return jsonify({"success": False, "error": str(exc),
                         "message": "Prediction failed. Check server logs for details."}), 500

    except Exception as exc:  # noqa: BLE001
        logger.exception("Unexpected error in /predict")
        return jsonify({"success": False, "error": str(exc),
                         "message": "Prediction failed. Check server logs for details."}), 500
