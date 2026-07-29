"""
exceptions.py
Author: Sachin | MediCare Project
"""


class MediCareMLError(Exception):
    """Base class for all ML-layer errors in MediCare."""


class ModelArtifactNotFoundError(MediCareMLError):
    """Raised when best_model.pkl, disease_encoder.pkl, or medicine_database.pkl
    can't be found on disk at startup."""


class InvalidPatientInputError(MediCareMLError):
    """Raised when the request body is missing required fields or has values
    out of the expected range."""


class PredictionFailedError(MediCareMLError):
    """Raised when the underlying sklearn pipeline raises during predict()/
    predict_proba()."""
