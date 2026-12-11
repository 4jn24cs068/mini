"""
Feature Extraction Module for AegisAPI Python ML Microservice.

Transforms raw API request telemetry into a 7-dimensional numerical feature vector
consumed by Scikit-learn's Isolation Forest anomaly detector.
"""

from typing import Dict, List, Any
import numpy as np

METHOD_ENCODING: Dict[str, int] = {
    "GET": 0,
    "POST": 1,
    "PUT": 2,
    "PATCH": 3,
    "DELETE": 4,
}

FEATURE_NAMES: List[str] = [
    "request_frequency",
    "method_code",
    "endpoint_frequency",
    "response_status",
    "failed_request_count",
    "request_size_bytes",
    "timing_interval_ms",
]


def extract_features(payload: Dict[str, Any]) -> np.ndarray:
    """
    Extract a 1x7 feature vector from an incoming API request telemetry dictionary.
    """
    method_raw = str(payload.get("method", "GET")).upper()
    method_code = METHOD_ENCODING.get(method_raw, 0)

    request_frequency = float(payload.get("requestFrequency", payload.get("request_frequency", 1.0)))
    endpoint_frequency = float(payload.get("endpointFrequency", payload.get("endpoint_frequency", 1.0)))
    response_status = float(payload.get("responseStatus", payload.get("response_status", 200)))
    failed_count = float(payload.get("failedCount", payload.get("failed_request_count", 0)))
    request_size = float(payload.get("requestSize", payload.get("request_size_bytes", 256)))
    timing_interval_ms = float(payload.get("timingIntervalMs", payload.get("timing_interval_ms", 450.0)))

    vector = np.array(
        [[
            max(0.0, request_frequency),
            float(method_code),
            max(0.0, endpoint_frequency),
            max(100.0, min(599.0, response_status)),
            max(0.0, failed_count),
            max(0.0, request_size),
            max(1.0, timing_interval_ms),
        ]],
        dtype=np.float64,
    )
    return vector


def extract_batch_features(records: List[Dict[str, Any]]) -> np.ndarray:
    """
    Extract an Nx7 feature matrix from a list of API telemetry dictionaries.
    """
    if not records:
        return np.empty((0, len(FEATURE_NAMES)), dtype=np.float64)
    return np.vstack([extract_features(record) for record in records])
