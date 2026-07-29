# Model Selection Justification

**Selected model:** Random Forest (tuned)
**Test accuracy:** 77.14%
**Classes:** 9 (Asthma, Diabetes, Hypertension, Influenza, Migraine, Osteoporosis, Other, Pneumonia, Stroke)
**Numeric features:** ['age', 'blood_pressure', 'cholesterol_level', 'age_scaled', 'bp_scaled', 'chol_scaled']
**Categorical features:** ['fever', 'cough', 'fatigue', 'difficulty_breathing', 'gender', 'outcome_variable', 'risk_level']

## Why this model
Random Forest and SVM (RBF) were grid-searched over
['clf__n_estimators', 'clf__max_depth', 'clf__min_samples_split'] and ['clf__C', 'clf__gamma', 'clf__kernel'] respectively;
Random Forest (tuned) generalised best on held-out data with a train/validation
accuracy gap of 38.38 percentage points.

## Known limitation (inherited from the original training design)
`outcome_variable` and `risk_level` are part of the model's input schema but
are not genuinely known before a prediction is made -- `risk_level` is even
computed as an OUTPUT in the backend for the same request. Ideally these
columns would be dropped and the model retrained without them; the current
backend passes neutral placeholders ('Negative', 'Low') to keep the encoder
in-vocabulary. See docs/ML_Documentation.md.
