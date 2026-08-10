#!/usr/bin/env python
"""Smoke test for RecommendationService"""
import sys
sys.path.insert(0, 'backend')

from recommendation.recommendation import RecommendationService
import pickle

# Load medicine database
medicine_db = pickle.load(open('models/medicine_database.pkl', 'rb'))

# Create service
service = RecommendationService(medicine_db=medicine_db)

print("=== Test 1: Known Disease ===")
pred = {"disease": "Influenza", "confidence": 0.95, "risk": "low"}
result = service.get_recommendation(pred)
print(f"Disease: {result['disease']}")
print(f"Status: {result['recommendation_status']}")
print(f"Doctor consultation: {result['doctor_consultation_required']}")
print(f"Medicines: {result['medicines'][:2]}")

print("\n=== Test 2: Unknown Disease ===")
pred = {"disease": "UnknownDisease", "confidence": 0.5, "risk": "low"}
result = service.get_recommendation(pred)
print(f"Disease: {result['disease']}")
print(f"Status: {result['recommendation_status']}")
print(f"Doctor consultation: {result['doctor_consultation_required']}")

print("\n=== Test 3: High Risk ===")
pred = {"disease": "Asthma", "confidence": 0.88, "risk": "high"}
result = service.get_recommendation(pred)
print(f"Disease: {result['disease']}")
print(f"Risk level: {result['risk_level']}")
print(f"Doctor consultation: {result['doctor_consultation_required']}")

print("\n=== Test 4: Batch Processing ===")
preds = [
    {"disease": "Diabetes", "confidence": 0.9, "risk": "low"},
    {"disease": "Asthma", "confidence": 0.85, "risk": "medium"},
    {"disease": "Mystery", "confidence": 0.4, "risk": "low"},
]
results = service.get_recommendations_batch(preds)
print(f"Batch size: {len(results)}")
print(f"Statuses: {[r['recommendation_status'] for r in results]}")

print("\n=== All Smoke Tests PASSED ===")
