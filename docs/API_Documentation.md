# MediCare API Documentation
**Author:** Sachin | MediCare Project — real-data version

## Base URL
`http://localhost:5000` (no `/api` prefix — matches the original app.py contract)

## `GET /health`
```json
{
  "status": "healthy",
  "model_loaded": true,
  "encoder_loaded": true,
  "medicine_db_entries": 10,
  "message": "Backend is running!"
}
```

## `GET /models`
```json
{
  "available_models": ["rf"],
  "current_model": "best_model",
  "diseases_count": 9,
  "diseases": ["Asthma","Bronchitis","Diabetes","Hypertension","Influenza","Migraine","Osteoporosis","Other","Stroke"]
}
```

## `POST /predict`

### Request
```json
{
  "fever": 1,
  "cough": 1,
  "fatigue": 0,
  "breathing": 0,
  "age": 45,
  "gender": 1,
  "bloodPressure": 1,
  "cholesterol": 1
}
```

| Field | Type | Values | Notes |
|---|---|---|---|
| `fever`, `cough`, `fatigue`, `breathing` | int | `0` / `1` | 1 = symptom present |
| `age` | int | `0`–`120` | |
| `gender` | int | `0` / `1` | 1 = male, 0 = female |
| `bloodPressure`, `cholesterol` | int | `0`, `1`, `2` | 0=low, 1=normal, 2=high |

### Success — `200`
```json
{
  "success": true,
  "disease": "Bronchitis",
  "confidence": 48.19,
  "top5": [
    {"disease": "Bronchitis", "confidence": 48.19},
    {"disease": "Other", "confidence": 22.4},
    {"disease": "Asthma", "confidence": 12.1}
  ],
  "risk": "high",
  "medicines": ["Albuterol inhaler - 2 puffs every 4-6 hrs", "..."],
  "advice": ["HUMIDITY: Use humidifier 24/7", "..."],
  "dosage_instructions": [],
  "foods_to_eat": [],
  "foods_to_avoid": [],
  "recovery_time": "",
  "when_to_see_doctor": "",
  "model_used": "rf",
  "timestamp": "2026-07-27T10:00:00"
}
```

### Errors
| Status | Cause |
|---|---|
| `400` | Missing/invalid field (see `utils/validators.py` for exact rules) |
| `503` | `best_model.pkl` / `disease_encoder.pkl` not found in `models/` |
| `500` | Unexpected inference failure |

### Known coverage gap
The model can predict **Migraine**, **Osteoporosis**, and **Other**, but
`medicine_database.pkl` has no entries for them — these get a generic
"consult a doctor" fallback (`medicines`/`advice` will contain that generic
message instead of disease-specific content). See `docs/ML_Documentation.md`.
