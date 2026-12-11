"""
Model Training Script for AegisAPI Python ML Microservice.

Generates a clearly-labeled synthetic demonstration dataset of normal and anomalous
API request telemetry, prepares and scales the 7 features, trains a Scikit-learn
Isolation Forest model, and persists the model bundle using Joblib.
"""

import json
import os
from datetime import datetime, timezone
from typing import Tuple, Dict, Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from feature_extraction import FEATURE_NAMES

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(BASE_DIR, "dataset")
MODELS_DIR = os.path.join(BASE_DIR, "models")
DATASET_PATH = os.path.join(DATASET_DIR, "synthetic_api_telemetry.csv")
MODEL_BUNDLE_PATH = os.path.join(MODELS_DIR, "isolation_forest_bundle.joblib")


def generate_synthetic_dataset(seed: int = 42) -> pd.DataFrame:
    """
    Generate synthetic demonstration dataset clearly labeled as synthetic.
    Contains 600 normal API samples and 60 anomalous traffic samples for evaluation.
    """
    rng = np.random.default_rng(seed)

    n_normal = 600
    normal_df = pd.DataFrame({
        "request_frequency": rng.normal(loc=4.5, scale=2.0, size=n_normal).clip(1.0, 15.0),
        "method_code": rng.choice([0, 1, 2, 3], size=n_normal, p=[0.62, 0.25, 0.08, 0.05]),
        "endpoint_frequency": rng.normal(loc=3.0, scale=1.5, size=n_normal).clip(1.0, 12.0),
        "response_status": rng.choice([200, 201, 204], size=n_normal, p=[0.85, 0.10, 0.05]),
        "failed_request_count": rng.choice([0, 1], size=n_normal, p=[0.93, 0.07]),
        "request_size_bytes": rng.normal(loc=420.0, scale=160.0, size=n_normal).clip(64.0, 1600.0),
        "timing_interval_ms": rng.normal(loc=650.0, scale=220.0, size=n_normal).clip(120.0, 2500.0),
        "synthetic_ground_truth": ["NORMAL"] * n_normal,
        "dataset_origin": ["SYNTHETIC_DEMONSTRATION_DATA"] * n_normal,
    })

    n_anomalous = 60
    anomalous_df = pd.DataFrame({
        "request_frequency": rng.uniform(35.0, 140.0, size=n_anomalous),
        "method_code": rng.choice([0, 1, 4], size=n_anomalous, p=[0.25, 0.45, 0.30]),
        "endpoint_frequency": rng.uniform(25.0, 95.0, size=n_anomalous),
        "response_status": rng.choice([401, 403, 429, 500], size=n_anomalous, p=[0.25, 0.30, 0.35, 0.10]),
        "failed_request_count": rng.integers(5, 35, size=n_anomalous),
        "request_size_bytes": rng.uniform(3800.0, 18500.0, size=n_anomalous),
        "timing_interval_ms": rng.uniform(5.0, 45.0, size=n_anomalous),
        "synthetic_ground_truth": ["ANOMALY"] * n_anomalous,
        "dataset_origin": ["SYNTHETIC_DEMONSTRATION_DATA"] * n_anomalous,
    })

    combined = pd.concat([normal_df, anomalous_df], ignore_index=True)
    combined = combined.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return combined


def train_and_save_model(contamination: float = 0.09, n_estimators: int = 150) -> Dict[str, Any]:
    """
    Prepare dataset, fit StandardScaler + IsolationForest, evaluate on synthetic
    validation labels, and save Joblib bundle to models/.
    """
    os.makedirs(DATASET_DIR, exist_ok=True)
    os.makedirs(MODELS_DIR, exist_ok=True)

    df = generate_synthetic_dataset()
    df.to_csv(DATASET_PATH, index=False)

    # Train primarily on normal baseline + small contamination ratio
    X = df[FEATURE_NAMES].to_numpy(dtype=np.float64)
    y_true = (df["synthetic_ground_truth"] == "ANOMALY").astype(int).to_numpy()

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    model = IsolationForest(
        n_estimators=n_estimators,
        contamination=float(max(0.01, min(0.45, contamination))),
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_scaled)

    # IsolationForest outputs -1 for anomaly, 1 for normal
    raw_preds = model.predict(X_scaled)
    y_pred = (raw_preds == -1).astype(int)

    tp = int(np.sum((y_pred == 1) & (y_true == 1)))
    fp = int(np.sum((y_pred == 1) & (y_true == 0)))
    fn = int(np.sum((y_pred == 0) & (y_true == 1)))
    tn = int(np.sum((y_pred == 0) & (y_true == 0)))

    precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
    recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
    f1 = round((2 * precision * recall) / (precision + recall), 4) if (precision + recall) > 0 else 0.0

    metadata = {
        "modelVersion": f"iforest-v1-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "datasetOrigin": "SYNTHETIC_DEMONSTRATION_DATA",
        "sampleCount": int(len(df)),
        "featureNames": FEATURE_NAMES,
        "contamination": contamination,
        "nEstimators": n_estimators,
        "syntheticEvaluation": {
            "truePositives": tp,
            "falsePositives": fp,
            "falseNegatives": fn,
            "trueNegatives": tn,
            "precision": precision,
            "recall": recall,
            "f1Score": f1,
        },
    }

    bundle = {
        "model": model,
        "scaler": scaler,
        "metadata": metadata,
    }
    joblib.dump(bundle, MODEL_BUNDLE_PATH)

    meta_path = os.path.join(MODELS_DIR, "model_metadata.json")
    with open(meta_path, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    return metadata


if __name__ == "__main__":
    result = train_and_save_model()
    print(json.dumps(result, indent=2))
