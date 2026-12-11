"""
Flask REST Microservice for AegisAPI Isolation Forest Threat Detection.

Endpoints:
- GET  /health   -> Service readiness, model metadata, and feature list
- POST /predict  -> Evaluate single API request feature vector
- POST /train    -> Retrain Isolation Forest on synthetic demonstration dataset
"""

import os
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

from predict import AnomalyDetector

load_dotenv()

app = Flask(__name__)
CORS(app)

detector = AnomalyDetector()


@app.get("/health")
def health():
    metadata = detector.bundle["metadata"] if detector.bundle else {}
    return jsonify({
        "status": "online",
        "service": "aegisapi-python-ml-service",
        "algorithm": "IsolationForest (scikit-learn)",
        "modelLoaded": detector.bundle is not None,
        "metadata": metadata,
    }), 200


@app.post("/predict")
def predict():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload"}), 400

    try:
        result = detector.predict(payload)
        return jsonify(result), 200
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {str(exc)}"}), 500


@app.post("/train")
def train():
    payload = request.get_json(silent=True) or {}
    contamination = float(payload.get("contamination", 0.09))
    n_estimators = int(payload.get("nEstimators", 150))

    try:
        metadata = detector.retrain(contamination=contamination, n_estimators=n_estimators)
        return jsonify({
            "status": "trained",
            "message": "Isolation Forest model retrained on synthetic demonstration dataset.",
            "metadata": metadata,
        }), 200
    except Exception as exc:
        return jsonify({"error": f"Training failed: {str(exc)}"}), 500


if __name__ == "__main__":
    port = int(os.getenv("ML_SERVICE_PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=False)
