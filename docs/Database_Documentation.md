# Database Documentation
**Project:** MediCare AI — Disease Symptom Checker
**Scope:** This project has no traditional database server; "the database" is the
set of flat files (CSV/pickle) shipped alongside `app.py`. This document is the
data dictionary for those files — schema, meaning, encodings, and how they relate.

---

## 1. Overview of data assets

| File | Type | Role |
|---|---|---|
| `Cleaned_Dataset.csv` / `.xlsx` | Tabular (349 rows) | Training data for the ML model |
| `Cleaned_Dataset_FINAL.csv` | Tabular (300 rows) | De-duplicated, type-corrected version (this project's cleaning output) |
| `best_model.pkl` | scikit-learn Pipeline (joblib) | Trained classifier — predicts `disease` from patient inputs |
| `disease_encoder.pkl` | scikit-learn `LabelEncoder` | Maps the model's numeric class output back to a disease name |
| `medicine_database.pkl` | Python dict | Care-guidance knowledge base (medicines/advice/food) for 10 diseases |
| `knowledge_base/*.csv` | Tabular (8 files) | Flat-file export of `medicine_database.pkl` plus two derived reference tables |

---

## 2. `Cleaned_Dataset` — training data schema

| Column | Type | Values / Range | Notes |
|---|---|---|---|
| `disease` | string (category) | 116 unique diagnoses (114 after cleaning) | **Target label.** High cardinality — see Section 5 |
| `fever` | string | `Yes` / `No` | Symptom flag |
| `cough` | string | `Yes` / `No` | Symptom flag |
| `fatigue` | string | `Yes` / `No` | Symptom flag |
| `difficulty_breathing` | string | `Yes` / `No` | Symptom flag |
| `age` | integer | 19–90 | Patient age in years |
| `gender` | string | `female` / `male` (→ `Female`/`Male` after cleaning) | |
| `blood_pressure` | integer | `0`, `1`, `2` | **Pre-encoded ordinal bucket** — NOT raw mmHg. Interpreted as Low/Normal/High based on context in `app.py`, but the exact numeric thresholds used to create this encoding are not present in any file and should be confirmed with whoever built the original encoder |
| `cholesterol_level` | integer | `0`, `1`, `2` | Same caveat as `blood_pressure` — pre-encoded bucket, not mg/dL |
| `outcome_variable` | string | `Positive` / `Negative` | Binary label of unclear exact meaning in isolation (likely "condition confirmed" vs not) — not consumed by `app.py`'s `/predict` endpoint |
| `age_scaled` | float | z-score of `age` | Redundant with `age` — see Section 6 |
| `bp_scaled` | float | z-score of `blood_pressure` | Redundant with `blood_pressure` |
| `chol_scaled` | float | z-score of `cholesterol_level` | Redundant with `cholesterol_level` |
| `risk_level` | string | `Low` / `Medium` / `High` | Appears to be **derived** from age + blood_pressure + cholesterol_level (see EDA notebook 02) rather than independently measured |

**Added by the cleaning/feature-engineering pass** (`Cleaned_Dataset_FINAL.csv` only):
| Column | Type | Notes |
|---|---|---|
| `age_group` | category | Binned age: `0-18`, `19-35`, `36-50`, `51-65`, `66+` |
| `symptom_count` | int8 (0–4) | Count of `Yes` symptoms across the four flags |

---

## 3. `best_model.pkl`

A scikit-learn `Pipeline` (saved with `joblib`), trained to predict `disease`
(reduced to 9 output classes — see Section 5) from patient inputs.

**Could not be loaded in this environment** — attempting `joblib.load()` raised:
```
AttributeError: Can't get attribute '_RemainderColsList' on module 'sklearn.compose._column_transformer'
```
This is a **scikit-learn version mismatch** between the environment that trained/pickled
the model and the environment trying to load it. `_RemainderColsList` is an internal
class introduced in a specific scikit-learn release; loading this file requires the
same (or a compatible) scikit-learn version it was pickled with. **Action needed:**
confirm the exact scikit-learn version used during training (check `requirements.txt`
or the training notebook/script) and pin that version wherever `app.py` runs.

**Expected input**, reverse-engineered from `app.py`'s `/predict` handler — a
DataFrame with these columns, in this order isn't required (named columns), but
all of these must be present:

| Column | Source in `app.py` | Type |
|---|---|---|
| `fever` | `int(data.get('fever', 0))` | 0/1 |
| `cough` | `int(data.get('cough', 0))` | 0/1 |
| `fatigue` | `int(data.get('fatigue', 0))` | 0/1 |
| `difficulty_breathing` | `int(data.get('breathing', 0))` | 0/1 |
| `age` | `int(data.get('age', 30))` | integer |
| `gender` | `'male' if gender==1 else 'female'` | string |
| `blood_pressure` | `int(data.get('bloodPressure', 1))` | 0/1/2 |
| `cholesterol_level` | `int(data.get('cholesterol', 1))` | 0/1/2 |
| `age_scaled` | patched to equal `age` if missing | float |
| `bp_scaled` | patched to equal `blood_pressure` if missing | float |
| `chol_scaled` | patched to equal `cholesterol_level` if missing | float |
| `outcome_variable` | patched to `0` if missing | int |
| `risk_level` | patched to `0` if missing | int |

**Caution:** the "patch" logic in `app.py` fills `age_scaled`/`bp_scaled`/`chol_scaled`
with the *raw* (unscaled) value rather than a true z-score, and fills
`outcome_variable`/`risk_level` with a constant `0` rather than a real value. If the
model was actually trained on properly scaled features and a real `risk_level`, this
patch silently feeds it slightly wrong inputs at inference time. Confirm this against
the original training script before trusting production predictions.

**Output:** `model.predict(input_df)` returns an integer class index; `model.predict_proba(input_df)`
returns a probability per class. The index is converted to a disease name via
`disease_encoder.pkl` (Section 4).

---

## 4. `disease_encoder.pkl`

A `sklearn.preprocessing.LabelEncoder` with **9 classes**:

```
['Asthma', 'Bronchitis', 'Diabetes', 'Hypertension', 'Influenza',
 'Migraine', 'Osteoporosis', 'Other', 'Stroke']
```

This confirms the model does **not** predict all 114–116 diseases present in the
raw dataset. At some point before training, the original developer grouped every
disease outside these 8 named ones into a single `Other` bucket — a reasonable
response to the extreme class imbalance documented in `Data_Cleaning_Report.md`
and EDA Notebook 02 (61 of 116 diseases appear exactly once). The mapping from
every original disease name to this 9-class scheme is reconstructed in
`knowledge_base/kb_disease_model_class_mapping.csv`.

**Practical implication:** the deployed model can only ever answer with one of
these 9 labels — if a user's symptoms match a disease not in this list (e.g.
"Migraine" is in, but "Epilepsy" is not), the model will return `Other` or
misclassify into one of the 8 named diseases, whichever the classifier scores
highest.

---

## 5. `medicine_database.pkl` → Knowledge Base CSVs

`medicine_database.pkl` is a Python dict keyed by disease name, covering exactly
the **10** diseases below (note: this is a *different* set than the model's 9
classes — it includes `Depression`, `Pneumonia`, `Common Cold`, and
`Anxiety Disorders`, none of which the model can currently predict, and is
missing `Osteoporosis`, which the model *can* predict):

```
Influenza, Asthma, Diabetes, Hypertension, Pneumonia,
Common Cold, Bronchitis, Depression, Stroke, Anxiety Disorders
```

Each entry has the schema:

| Key | Type | Description |
|---|---|---|
| `medicines` | list[str] | Suggested medicines with dosage, e.g. `"💊 Oseltamivir (Tamiflu) 75mg - Take twice daily for 5 days"` |
| `dosage_instructions` | list[str] | Additional timing/administration notes |
| `advice` | list[str] | Self-care / lifestyle guidance |
| `foods_to_eat` | list[str] | Recommended foods |
| `foods_to_avoid` | list[str] | Foods to avoid |
| `recovery_time` | str | Free-text expected recovery window |
| `when_to_see_doctor` | str | Free-text red-flag guidance |

This was exported into 8 flat CSV files under `knowledge_base/` for easier
consumption outside Python:

| File | Grain | Columns |
|---|---|---|
| `kb_disease_summary.csv` | 1 row per disease (10 rows) | `disease, medicine_count, advice_count, recovery_time, when_to_see_doctor` |
| `kb_medicines.csv` | 1 row per (disease, medicine) (40 rows) | `disease, order, medicine` |
| `kb_dosage_instructions.csv` | 1 row per (disease, instruction) (39 rows) | `disease, order, instruction` |
| `kb_advice.csv` | 1 row per (disease, advice item) (60 rows) | `disease, order, advice` |
| `kb_foods_to_eat.csv` | 1 row per (disease, food) (38 rows) | `disease, order, food` |
| `kb_foods_to_avoid.csv` | 1 row per (disease, food) (33 rows) | `disease, order, food` |
| `kb_disease_model_class_mapping.csv` | 1 row per unique disease in `Cleaned_Dataset` (114 rows) | `disease, model_class` — maps every raw disease name to one of the model's 9 output classes (`Other` for the 106 not individually modeled) |
| `kb_disease_symptom_profile.csv` | 1 row per unique disease (114 rows) | `disease, record_count, avg_age, pct_fever, pct_cough, pct_fatigue, pct_difficulty_breathing, avg_blood_pressure_code, avg_cholesterol_code, most_common_risk_level` — descriptive statistics per disease from the training data, useful as a quick reference or for a "typical profile" feature in the frontend |

### Coverage gap to flag
Only 10 of the 114 cleaned diseases (and only 6 of the model's 9 predictable
classes — `Depression`, `Pneumonia`, `Common Cold`, `Anxiety Disorders` are in
the knowledge base but **not** predictable by the model; `Osteoporosis` is
predictable but **has no knowledge-base entry**) have care guidance. `app.py`
falls back to a generic "consult a doctor" message for any disease not found in
`COMPLETE_MEDICINE_DB`. Before expanding the model's disease coverage, the
knowledge base should be expanded to match — right now the two don't fully align.

---

## 6. Relationships between the files

```
Cleaned_Dataset.csv ──(training)──► best_model.pkl ──(predicts class index)──► disease_encoder.pkl ──(class name)──► medicine_database.pkl ──► care guidance shown to user
                                                                                      │
                                                                                      └─(only 9 of these names are ever produced)
```

- `Cleaned_Dataset` is the single source of truth for what the model was trained on.
- `best_model.pkl` and `disease_encoder.pkl` are a matched pair — the encoder's
  class list must exactly match the classes the model was trained to output, in
  the same order. If either file is regenerated independently of the other,
  predictions will silently point to the wrong disease name.
- `medicine_database.pkl` is looked up **after** prediction, keyed by the disease
  name the encoder returns — it has no direct dependency on the model or dataset,
  which is why its disease coverage has drifted out of sync with the model's (Section 5).

---

## 7. Recommendations
1. Pin and record the exact scikit-learn version `best_model.pkl` was trained
   with, so it can be loaded reliably in any deployment environment.
2. Reconcile the three disease lists — the model's 9 classes, the knowledge
   base's 10 diseases, and the full 114 in the raw data — into one documented
   source of truth, and fill the gaps identified in Section 5.
3. Verify the scaling patch in `app.py`'s `/predict` handler (Section 3) against
   the original training pipeline; it currently substitutes raw values where
   scaled ones were likely expected.
4. Document the exact numeric thresholds behind the `blood_pressure`/
   `cholesterol_level` 0/1/2 encoding — this project's files never expose them.
