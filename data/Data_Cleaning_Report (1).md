# Data Cleaning Report
**Dataset:** `Cleaned_Dataset.xlsx` / `Cleaned_Dataset.csv` (Disease Symptom & Risk dataset used by `app.py`)
**Analyst:** Senior Data Analyst review
**Date:** July 20, 2026

---

## 1. Dataset Inspection

| Metric | Value |
|---|---|
| Sheets | 1 (`Cleaned_Dataset`) |
| Rows (original) | 349 |
| Columns (original) | 14 |
| Duplicate rows (exact) | 49 |
| Missing values | 0 (in any column) |
| Memory usage (original) | ~164 KB |

**Columns & original dtypes**

| Column | Type | Description |
|---|---|---|
| disease | object/str | Target label — 116 unique diagnoses |
| fever, cough, fatigue, difficulty_breathing | object/str | Binary symptom flags (`Yes`/`No`) |
| age | int64 | Patient age (19–90) |
| gender | object/str | `female` / `male` (lower-case) |
| blood_pressure | int64 | **Pre-encoded ordinal bucket** {0,1,2}, not raw mmHg |
| cholesterol_level | int64 | **Pre-encoded ordinal bucket** {0,1,2}, not raw mg/dL |
| outcome_variable | object/str | `Positive` / `Negative` |
| age_scaled, bp_scaled, chol_scaled | float64 | Standardized (z-score) versions of age/BP/cholesterol |
| risk_level | object/str | `Low` / `Medium` / `High` |

The file had already been through a prior cleaning pass (hence the name and the presence of scaled columns), but a full audit still surfaced real, actionable issues — detailed below.

---

## 2. Data Quality Assessment (issue by issue)

| Issue | Found? | Detail |
|---|---|---|
| Missing values | **No** | 0 nulls across all 349 rows × 14 columns |
| Duplicate rows | **Yes** | 49 fully identical rows (all 14 fields match) |
| Incorrect data types | **Yes** | Symptom flags, gender, outcome, risk_level stored as generic strings instead of categoricals; BP/cholesterol stored as `int64` when they only take 3 discrete values |
| Invalid values | No | Ages, BP/cholesterol codes, symptom flags all within expected domains |
| Blank spaces | No | No leading/trailing whitespace detected in any text column |
| Leading/trailing spaces | No | Same as above |
| Mixed formatting | **Yes** | `disease` mixes full names, abbreviations in parentheses, and truncated fragments (see below) |
| Inconsistent capitalization | **Yes** | `gender` is lower-case (`female`, `male`) while every other categorical column (`disease`, `outcome_variable`, `risk_level`) is Title Case |
| Special characters | No | No stray symbols/encoding artifacts found |
| Impossible values | No | No negative ages, no BP/cholesterol codes outside {0,1,2}, no age > 120 |
| Outliers | Minor | See Section 8 — a handful of statistically-flagged but clinically plausible values |
| Constant columns | No | Every column has ≥2 distinct values |
| High-cardinality categoricals | **Yes** | `disease`: 116 unique categories across only 349 rows — 61 diseases appear exactly once |

### Critical finding: truncated / malformed category values
Five `disease` entries were cut off, almost certainly by a prior Excel/CSV export that truncated long strings:

| Truncated value found in file | Reconstructed value |
|---|---|
| `Myocardial Infarction (Heart...` | `Myocardial Infarction (Heart Attack)` |
| `Chronic Obstructive Pulmonary...` | `Chronic Obstructive Pulmonary Disease (COPD)` |
| `Obsessive-Compulsive Disorde...` | `Obsessive-Compulsive Disorder (OCD)` |
| `Systemic Lupus Erythematosus...` | `Systemic Lupus Erythematosus (SLE)` |
| `Eating Disorders (Anorexia` | `Eating Disorders (Anorexia, Bulimia)` *(assumption — see note)* |

The first three completions are **confirmed**, because the full (non-truncated) spelling of that exact disease already exists elsewhere in the same column — the truncated row is simply a second, malformed spelling of a category that already existed (e.g., `Chronic Obstructive Pulmonary Disease (COPD)` appears 4 times elsewhere, and the truncated fragment is row 61's version of the same disease). The fifth (`Eating Disorders...`) has no untruncated twin in the data, so its completion is a reasonable clinical-naming assumption, not a verified match — **flagged for confirmation against the original source system**.

### Near-duplicate category names (naming inconsistency vs. genuine distinct condition)
| Pair found | Same condition? | Action taken |
|---|---|---|
| `Urinary Tract Infection` (5 rows) vs `Urinary Tract Infection (UTI)` (3 rows) | **Yes** — same condition, just written two ways | **Merged** into `Urinary Tract Infection (UTI)` |
| `Hepatitis` (3 rows) vs `Hepatitis B` (2 rows) | Ambiguous — `Hepatitis B` is a specific viral subtype, `Hepatitis` may mean the same or a different type | **Left separate**, flagged for a domain expert to confirm before merging |
| `Kidney Disease` (5 rows) vs `Chronic Kidney Disease` (1 row) | Ambiguous — could be a severity distinction, not a naming error | **Left separate**, flagged for review |

### High cardinality of `disease`
116 unique diagnoses across 349 rows (114 after de-duplication/merging on a de-duplicated 300-row dataset) means the average class has fewer than 3 examples, and 61 classes are singletons. This is the single biggest risk to any downstream classifier — see Section 9/12 recommendations.

---

## 3. Missing Value Treatment
**No missing values exist in any column** — no imputation was necessary. The pipeline still includes a defensive median/mode-fill branch (median for numeric, mode for categorical) so the same script is safe to reuse if a future data pull does contain nulls, but nothing was triggered on this dataset.

---

## 4. Duplicate Handling
- **49 exact duplicate rows** were found (identical across all 14 original columns) and **removed**, keeping the first occurrence of each. **349 → 300 rows.**
- *Justification:* identical records add no new information and would silently inflate the frequency of whichever disease/symptom combination happened to be duplicated, biasing both descriptive statistics and any model trained on the data.
- **Near-duplicates** (same disease + same symptom profile + same demographics, but a different `outcome_variable`) were checked separately: **0 such rows** remained after removing exact duplicates in this dataset. Had any existed, they would **not** have been auto-removed, since a differing outcome for an otherwise-matching clinical profile is legitimate real-world variation, not a data error.

---

## 5. Data Type Conversion

| Column | Before | After | Why |
|---|---|---|---|
| fever, cough, fatigue, difficulty_breathing | object | `category` | 2-level nominal flag; category dtype is memory-efficient and self-documenting |
| gender | object | `category` | 2-level nominal |
| outcome_variable | object | `category` | Binary target label |
| risk_level | object | **ordered** `category` (Low < Medium < High) | Preserves the natural ordering for any model or chart that should respect rank |
| disease | object | `category` | Nominal, but flagged as high-cardinality (114 levels) |
| blood_pressure, cholesterol_level | int64 | int8 | Already pre-encoded ordinal buckets {0,1,2}; int8 is sufficient and memory-efficient. **Column names/units are not raw clinical measurements** — documented rather than renamed, to avoid breaking the existing `app.py`/model pipeline that expects these exact column names |
| age | int64 | int8 | Range 19–90 fits comfortably in int8 |
| age_scaled, bp_scaled, chol_scaled | float64 | float32 | Precision loss is negligible for standardized features; halves memory |

Net effect: memory usage dropped from **~164 KB to ~16 KB** (≈90% reduction) purely from right-sizing types, on top of the row reduction from de-duplication.

---

## 6. Text Cleaning
- Stripped leading/trailing whitespace across all text columns (defensive — **zero** rows actually needed it).
- Repaired the 5 truncated `disease` values (Section 2).
- Merged the `Urinary Tract Infection` / `Urinary Tract Infection (UTI)` naming variant.
- Standardized `gender` to Title Case (`female` → `Female`, `male` → `Male`) to match the casing convention used by every other categorical column.
- No punctuation stripping, hidden characters, or spelling fixes were needed beyond the above — the rest of the text data was already clean.

---

## 7. Date Cleaning
**Not applicable.** The dataset contains no date/datetime columns, so no date-format standardization, invalid-date handling, or date-part extraction (year/month/quarter/week/day) applies here.

---

## 8. Outlier Detection (report only — nothing removed)

| Column | Method | Outlier count | Min | Max | Recommendation |
|---|---|---|---|---|---|
| age | IQR | 1 | 19 | 90 | Review manually — likely genuine, not a data-entry error; do not drop |
| age_scaled | IQR | 2 | -2.09 | 3.34 | Same underlying values as `age`; same conclusion |
| bp_scaled | IQR | 0 | -2.42 | 0.97 | No action needed |
| chol_scaled | IQR | 0 | -2.10 | 0.95 | No action needed |
| blood_pressure | IQR (not applicable) | — | 0 | 2 | Discrete 3-level code; IQR/Z-score outlier detection is not meaningful here |
| cholesterol_level | IQR (not applicable) | — | 0 | 2 | Same as above |

No values were removed automatically, per instructions. The single age outlier (age 90) is medically plausible and should stay unless a subject-matter expert flags it as a data-entry error.

---

## 9. Validation Rules

| Rule | Violations found |
|---|---|
| Negative age | 0 |
| Age > 120 | 0 |
| Negative blood pressure code | 0 |
| Negative cholesterol code | 0 |
| Blood pressure code outside {0,1,2} | 0 |
| Cholesterol code outside {0,1,2} | 0 |
| Future dates | N/A — no date columns |
| Invalid IDs | N/A — no ID column in this dataset |
| Invalid gender values | 0 |
| Invalid Yes/No symptom values | 0 |

All validation checks **passed** — the dataset has no impossible or out-of-range values.

---

## 10. Feature Engineering
Two features were added because they have clear downstream value for both analysis and the existing ML pipeline:

- **`age_group`** — binned age category (`0-18`, `19-35`, `36-50`, `51-65`, `66+`), useful for demographic breakdowns and as a lower-cardinality alternative to raw age in some models.
- **`symptom_count`** — integer count (0–4) of positive symptoms (`fever`+`cough`+`fatigue`+`difficulty_breathing`), a simple severity proxy that is often a stronger single predictor than four separate binary flags.

No profit/revenue/margin features were created — not applicable to this clinical dataset.

---

## 11. Final Cleaning Summary

| Metric | Before | After |
|---|---|---|
| Rows | 349 | 300 |
| Columns | 14 | 16 |
| Duplicate rows | 49 | 0 |
| Missing values | 0 | 0 |
| Disease categories | 116 | 114 (5 truncation repairs + 1 naming merge, net −2 unique labels since repairs mapped into existing categories) |
| Memory usage | ~164 KB | ~16 KB |
| Columns converted (dtype) | — | 12 |
| Outliers found (flagged, not removed) | — | 3 (all in age/age_scaled) |
| Columns cleaned (text) | — | 2 (`disease`, `gender`) |
| Features created | — | 2 (`age_group`, `symptom_count`) |

---

## 12. Deliverables & Recommendations

**Deliverables produced:**
1. Cleaned dataset — `Cleaned_Dataset_FINAL.csv` and `Cleaned_Dataset_FINAL.xlsx` (300 rows × 16 columns)
2. This report — `Data_Cleaning_Report.md`
3. Full transformation log — every action listed in Sections 3–10 above, also saved as `transformation_log.txt`
4. Cleaning pipeline code — `cleaning_pipeline.py` (reproducible, re-runnable, fully commented)
5. Outlier detail table — `outlier_report.csv`

**Recommendations before machine learning:**
1. **Confirm the two ambiguous naming decisions** with a domain expert: `Hepatitis` vs `Hepatitis B`, and `Kidney Disease` vs `Chronic Kidney Disease`. If they should be merged, the model's class list shrinks further.
2. **Address the high-cardinality target.** With 114 classes and many singletons in only 300 rows, a straight multi-class classifier will struggle — consider: grouping diseases into broader categories (e.g., by symptom similarity or organ system), collecting more data for rare classes, or evaluating with stratified/leave-one-out validation rather than a standard train/test split.
3. **Verify the `blood_pressure`/`cholesterol_level` encoding** with whoever built the original encoder — confirm 0/1/2 really means Low/Normal/High (or whatever the intended mapping is) before presenting these as clinical values to end users of the Flask app.
4. **Re-fit `disease_encoder.pkl` and retrain `best_model.pkl`** against the corrected `disease` labels (the truncation repairs and UTI merge change the label set slightly) — the current model was trained on the pre-repair labels, so predictions in `app.py` referencing the fixed category names will not match until the encoder/model are regenerated.
5. **Consider dropping or de-prioritizing the four symptom flags in favor of `symptom_count`** in a first-pass simple model, then testing whether the individual flags add lift once the class-imbalance issue is addressed.
6. **Watch for leakage between `risk_level` and `age`/`blood_pressure`/`cholesterol_level`** — since `risk_level` is very likely *derived* from age/BP/cholesterol (means increase from Low→Medium→High across all three), avoid using both `risk_level` and its component features as independent inputs to the same model unless that's an intentional design choice.

