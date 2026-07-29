# MediCare — Final Combined Package (Sachin's part, real data)

This **replaces** the earlier `MediCare_Sachin` draft. That draft assumed a
generic 132-binary-symptom dataset per the playbook template; your actual
internship files (`best_model.pkl`, `disease_encoder.pkl`,
`medicine_database.pkl`, `Cleaned_Dataset.csv`) use a **different, smaller
schema** (4 yes/no symptoms + age/gender/blood pressure/cholesterol). You
can't merge the two — this package rebuilds the playbook's required
structure (notebooks 03/04, modular Flask backend with app-factory pattern,
blueprints, controllers, ML loader) **around the real data**, keeping your
original `.pkl`/`.csv` files untouched.

## What changed vs. the two earlier packages

| | `MediCare_Sachin` (old) | `MediCare_Real_Fixed` | **This package** |
|---|---|---|---|
| Dataset | fictional 132-symptom | real `Cleaned_Dataset.csv` | real `Cleaned_Dataset.csv` |
| Architecture | modular (playbook-compliant) | flat single `app.py` | **modular (playbook-compliant)** |
| Bug fixes (Yes/No encoding, scaling, medicine_db usage) | n/a (different schema) | ✅ applied | ✅ applied |
| Notebooks 03/04 | generic, don't match real pickles | none | **rewritten to match the real pipeline** |

## Structure

```
MediCare_Final/
├── notebooks/
│   ├── 03_model_training.ipynb     ← retrains on Cleaned_Dataset.csv, saves best_model.pkl + disease_encoder.pkl
│   └── 04_model_comparison.ipynb   ← GridSearchCV tuning + learning curve
├── models/
│   ├── best_model.pkl              ← YOUR original file, unchanged
│   ├── disease_encoder.pkl         ← YOUR original file, unchanged
│   └── medicine_database.pkl       ← YOUR original file, unchanged
├── data/
│   └── Cleaned_Dataset.csv         ← YOUR original file, unchanged
├── backend/
│   ├── app.py                      ← Flask app factory (playbook Section 2 pattern)
│   ├── config.py
│   ├── ml/
│   │   ├── predictor.py            ← all 2 critical bugs from the audit fixed here
│   │   ├── model_loader.py         ← singleton loader (model + medicine_db)
│   │   └── exceptions.py
│   ├── routes/predict_routes.py    ← POST /predict, GET /health, GET /models
│   ├── controllers/prediction_controller.py
│   └── utils/validators.py
├── templates/                      ← index.html / about.html / contact.html
├── docs/
│   ├── API_Documentation.md
│   └── ML_Documentation.md
├── requirements.txt                ← scikit-learn==1.6.1 pinned
└── README.md                       ← this file
```

## I actually tested this (not just written blind)

- Ran `notebooks/03_model_training.ipynb`'s full logic against the real
  `Cleaned_Dataset.csv` → Random Forest wins at ~74% test accuracy (small,
  imbalanced dataset — see `docs/ML_Documentation.md` for the caveat).
- **Then restored your original `best_model.pkl`/`disease_encoder.pkl`**
  (running the notebook overwrites `models/`, which briefly clobbered your
  originals during my testing — confirmed via checksum and put back
  byte-for-byte identical before packaging this zip).
- Ran the real, restored pickles through `ml/predictor.py` end-to-end — got
  correct, symptom-sensitive predictions (a "sick" profile → Bronchitis
  44.7%, a "healthy" profile → Other 68.9%).
- Ran the full `prediction_controller.py` — confirmed real
  `medicine_database.pkl` content (medicines, advice, dosage instructions,
  foods to eat/avoid, recovery time) now actually flows into the response,
  fixing the "loaded but never used" bug from the original app.py.
- Verified `utils/validators.py` rejects missing fields / out-of-range age
  and accepts valid input.

## How to run

```bash
pip install -r requirements.txt   # scikit-learn==1.6.1 is required, don't let it upgrade
cd backend
python app.py
# → http://localhost:5000
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d '{"fever":1,"cough":1,"fatigue":0,"breathing":0,"age":45,"gender":1,"bloodPressure":1,"cholesterol":1}'
```

If you ever retrain (`notebooks/03_model_training.ipynb`), it will overwrite
`models/best_model.pkl` and `models/disease_encoder.pkl` with a freshly
trained pair — that's expected and fine, just re-run `04` afterward for
tuning.

## Still open (not something I can fix without more input from you)

1. **Migraine / Osteoporosis / Other have no medicine_database.pkl entry** —
   add real content for these 3 diseases if you want full coverage.
2. **`outcome_variable` / `risk_level` as model inputs** is a structural
   design smell inherited from the original training pipeline (documented in
   `docs/ML_Documentation.md`) — ideally retrain without them.
3. **Frontend** — this package is backend + ML only (Sachin's playbook
   scope); `templates/*.html` are minimal placeholders, not a real UI.
