"""
app.py
Author: Sachin | MediCare Project

Flask entry point using the Application Factory Pattern (per the playbook's
Section 2 architecture requirements), wired to the REAL model artifacts
(best_model.pkl, disease_encoder.pkl, medicine_database.pkl) and real patient
schema -- not the earlier generic 132-symptom draft.

Routes match the original provided app.py's contract (POST /predict,
GET /health, GET /models, GET / /about /contact) so any existing frontend
that already talks to that API keeps working unchanged.
"""
from __future__ import annotations

import logging
import os

from flask import Flask, jsonify, render_template
from flask_cors import CORS

from config import get_config
from routes.predict_routes import predict_bp


def create_app(config_object=None) -> Flask:
    app = Flask(
        __name__,
        template_folder=os.path.join(os.path.dirname(__file__), '..', 'templates'),
        static_folder=os.path.join(os.path.dirname(__file__), '..', 'templates'),
    )
    app.config.from_object(config_object or get_config())

    logging.basicConfig(
        level=logging.DEBUG if app.config["DEBUG"] else logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    logger = logging.getLogger(__name__)

    CORS(app, origins=app.config["ALLOWED_ORIGINS"])

    # /predict, /health, /models are registered WITHOUT a url prefix so the
    # API paths match the original app.py exactly (POST /predict, not
    # POST /api/predict) -- keeps any existing frontend integration working.
    app.register_blueprint(predict_bp)

    @app.route("/")
    def home():
        return render_template("index.html")

    @app.route("/about")
    def about():
        return render_template("about.html")

    @app.route("/contact")
    def contact():
        return render_template("contact.html")

    @app.errorhandler(404)
    def not_found(_e):
        return jsonify({"error": "Route not found", "status": 404}), 404

    @app.errorhandler(405)
    def method_not_allowed(_e):
        return jsonify({"error": "Method not allowed", "status": 405}), 405

    @app.errorhandler(500)
    def server_error(_e):
        logger.exception("Unhandled server error")
        return jsonify({"error": "Internal server error", "status": 500}), 500

    # Warm up the model at startup (fail loudly in logs, not by crashing import)
    with app.app_context():
        try:
            from ml.model_loader import get_medicine_db, get_predictor

            get_predictor(
                model_dir=app.config["MODEL_DIR"],
                data_dir=app.config["DATA_DIR"],
                fallback_scaling_stats=app.config["FALLBACK_SCALING_STATS"],
            )
            get_medicine_db(model_dir=app.config["MODEL_DIR"])
            logger.info("Model warm-up successful.")
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "Model failed to load at startup: %s. "
                "Run notebooks/03_model_training.ipynb to regenerate model artifacts, "
                "or confirm best_model.pkl / disease_encoder.pkl are in models/.",
                exc,
            )

    return app


if __name__ == "__main__":
    application = create_app()
    print("\n" + "=" * 60)
    print("MEDICARE AI - BACKEND SERVER")
    print("=" * 60)
    print(f"\nServer starting at http://localhost:{application.config['PORT']}")
    print("=" * 60 + "\n")
    application.run(
        host=application.config["HOST"],
        port=application.config["PORT"],
        debug=application.config["DEBUG"],
    )

