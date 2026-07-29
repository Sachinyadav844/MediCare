"""
validators.py
Author: Sachin | MediCare Project

Validates the JSON body of POST /predict against the real patient schema
(fever/cough/fatigue/breathing/age/gender/bloodPressure/cholesterol) --
matching the field names the original app.py's frontend contract used.
"""
from __future__ import annotations

from typing import Any

REQUIRED_FIELDS = ["fever", "cough", "fatigue", "breathing", "age", "gender",
                   "bloodPressure", "cholesterol"]


def validate_patient_input(data: dict[str, Any] | None) -> str:
    """Returns an empty string if valid, else a human-readable error message."""
    if data is None:
        return "Request body is empty or not valid JSON"

    missing = [f for f in REQUIRED_FIELDS if f not in data]
    if missing:
        return f"Missing required field(s): {missing}"

    try:
        age = int(data["age"])
    except (TypeError, ValueError):
        return "'age' must be an integer"
    if not (0 <= age <= 120):
        return "'age' must be between 0 and 120"

    for flag_field in ["fever", "cough", "fatigue", "breathing", "gender"]:
        try:
            val = int(data[flag_field])
        except (TypeError, ValueError):
            return f"'{flag_field}' must be 0 or 1"
        if val not in (0, 1):
            return f"'{flag_field}' must be 0 or 1"

    for scale_field in ["bloodPressure", "cholesterol"]:
        try:
            val = int(data[scale_field])
        except (TypeError, ValueError):
            return f"'{scale_field}' must be an integer"
        if val not in (0, 1, 2):
            return f"'{scale_field}' must be 0 (low), 1 (normal), or 2 (high)"

    return ""
