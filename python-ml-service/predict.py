"""
Prediction & Anomaly Scoring Module for AegisAPI Python ML Microservice.
"""

import json
import os
from datetime import datetime, timezone
from typing import Dict, Any, Optional

import joblib
import numpy as np

from feature_extraction import extract_features, FEATURE_NAMES
from train_model import MODEL_BUNDLE_PATH, train_and_save_model

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PREDICTION_LOG_PATH = os.path.join(BASE_DIR, "models", "prediction_logs.jsonl")


class AnomalyDetector:
    def __init__(self) -> None:
        self.bundle: Optional[Dict[str, Any]] = None
        self.load_or_train()

    def load_or_train(self) -> None:
        if os.path.exists(MODEL_BUNDLE_PATH):
            self.bundle = joblib.load(MODEL_BUNDLE_PATH)
        else:
            train_and_save_model()
            self.bundle = joblib.load(MODEL_BUNDLE_PATH)

    def retrain(self, contamination: float = 0.09, n_estimators: int = 150) -> Dict[str, Any]:
        metadata = train_and_save_model(contamination=contamination, n_estimators=n_estimators)
        self.bundle = joblib.load(MODEL_BUNDLE_PATH)
        return metadata

    def predict(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if self.bundle is None:
            self.load_or_train()

        assert self.bundle is not None
        model = self.bundle["model"]
        scaler = self.bundle["scaler"]
        metadata = self.bundle["metadata"]

        raw_vector = extract_features(payload)
        scaled_vector = scaler.transform(raw_vector)

        raw_pred = int(model.predict(scaled_vector)[0])  # -1 = anomaly, 1 = normal
        decision_score = float(model.decision_function(scaled_vector)[0])
        is_anomaly = raw_pred == -1

        # Normalize anomaly severity into [0.0, 1.0] where higher means more anomalous
        # decision_function < 0 indicates anomaly
        normalized_anomaly_risk = float(np.clip(0.5 - decision_score * 1.8, 0.0, 1.0))

        feature_map = {
            name: float(raw_vector[0][idx]) for idx, name in enumerate(FEATURE_NAMES)
        }

        result = {
            "isAnomaly": is_anomaly,
            "rawPrediction": raw_pred,
            "decisionFunctionScore": round(decision_score, 6),
            "anomalyScore": round(normalized_anomaly_risk, 4),
            "modelSource": "PYTHON_ISOLATION_FOREST",
            "modelVersion": metadata.get("modelVersion", "iforest-v1"),
            "datasetOrigin": metadata.get("datasetOrigin", "SYNTHETIC_DEMONSTRATION_DATA"),
            "features": feature_map,
            "predictedAt": datetime.now(timezone.utc).isoformat(),
        }

        self._log_prediction(result)
        return result

    def _log_prediction(self, record: Dict[str, Any]) -> None:
        try:
            os.makedirs(os.path.dirname(PREDICTION_LOG_PATH), exist_ok=True)
            with open(PREDICTION_LOG_PATH, "a", encoding="utf-8") as fh:
                fh.write(json.dumps(record) + "\n")
        except OSError:
            pass
