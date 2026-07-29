"""
config.py
Author: Sachin | MediCare Project

Configuration for the real-data version of the backend. Filenames match what
was actually handed off from the internship (best_model.pkl,
disease_encoder.pkl, medicine_database.pkl) rather than the generic
placeholder names used in earlier drafts.
"""
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


class Config:
    MODEL_DIR: str = os.environ.get(
        "MODEL_DIR", os.path.join(BASE_DIR, "..", "models")
    )
    DATA_DIR: str = os.environ.get(
        "DATA_DIR", os.path.join(BASE_DIR, "..", "data")
    )

    MODEL_FILENAME: str = os.environ.get("MODEL_FILENAME", "best_model.pkl")
    ENCODER_FILENAME: str = os.environ.get("ENCODER_FILENAME", "disease_encoder.pkl")
    MEDICINE_DB_FILENAME: str = os.environ.get(
        "MEDICINE_DB_FILENAME", "medicine_database.pkl"
    )
    DATASET_FILENAME: str = os.environ.get("DATASET_FILENAME", "Cleaned_Dataset.csv")

    # Hardcoded fallback scaling stats (population mean/std), used only if
    # DATASET_FILENAME can't be read at startup. Computed from and verified
    # against the real Cleaned_Dataset.csv's own age_scaled/bp_scaled/
    # chol_scaled columns to 6+ decimal places.
    FALLBACK_SCALING_STATS = {
        "age": (46.32378223495702, 13.085089852889405),
        "blood_pressure": (1.4269340974212035, 0.5906036739365564),
        "cholesterol_level": (1.3782234957020056, 0.6566951797459291),
    }

    ALLOWED_ORIGINS: list[str] = os.environ.get(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")

    DEBUG: bool = os.environ.get("FLASK_DEBUG", "true").lower() == "true"
    HOST: str = os.environ.get("FLASK_HOST", "0.0.0.0")
    PORT: int = int(os.environ.get("FLASK_PORT", 5000))


class DevelopmentConfig(Config):
    DEBUG = True


class ProductionConfig(Config):
    DEBUG = False


CONFIG_MAP = {"development": DevelopmentConfig, "production": ProductionConfig}


def get_config() -> type[Config]:
    env = os.environ.get("FLASK_ENV", "development")
    return CONFIG_MAP.get(env, DevelopmentConfig)
