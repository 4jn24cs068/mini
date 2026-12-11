# AegisAPI — AI-Powered API Security & Intelligent Threat Detection Platform

> **VTU Bachelor of Engineering (B.E.) Computer Science & Engineering Mini-Project**

---

## 1. Project Overview
AegisAPI is a full-stack Security Operations Center (SOC) web platform and API security gateway designed to monitor, analyze, and defend RESTful APIs against modern OWASP API Security Top 10 threats and behavioral traffic anomalies. It pairs a deterministic Node.js/Express security enforcement engine with Firebase Authentication, Cloud Firestore persistence, and a standalone Python 3.11 Scikit-learn Isolation Forest microservice.

---

## 2. Problem Statement
Modern web and mobile applications rely heavily on REST APIs that expose sensitive business objects and authentication endpoints. Traditional perimeter firewalls fail to inspect business-logic authorization flaws such as Broken Object Level Authorization (BOLA), subtle SQL/NoSQL injection indicators inside JSON bodies, distributed brute-force attempts, or anomalous API burst patterns. Furthermore, academic demonstrations often lack persistent telemetry or clear separation between rule-based checks and genuine machine learning inference.

---

## 3. Objectives
1. Enforce server-side **Authentication & RBAC** using Firebase ID tokens (`verifyIdToken`) and role-scoped Firestore Security Rules.
2. Implement **BOLA Ownership Validation** to prevent horizontal privilege escalation across user-owned resources.
3. Screen incoming API parameters and payloads for **SQL/NoSQL Injection Indicators** before database execution.
4. Track repeated authentication failures and request velocity via **Brute-Force Lockouts** and **Sliding-Window Rate Limiting (HTTP 429)**.
5. Compute an explainable **0–100 Risk Score** (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) attributing points between rule-based modules and ML anomaly detection.
6. Integrate a separate **Python 3.11 Scikit-learn Isolation Forest** microservice over HTTP with honest offline fallback behavior.
7. Provide an **Interactive Demonstration Center** and real-time analytics (Precision, Recall, F1-Score, FPR, Confusion Matrix) backed by Cloud Firestore.

---

## 4. Proposed System & Architecture

```
+----------------------------+          HTTPS / JSON + Bearer JWT          +----------------------------------+
|  React 19 + TypeScript UI  | ------------------------------------------> |  Node.js + Express.js Gateway    |
|  Tailwind CSS v4, Recharts | <------------------------------------------ |  (Port 3000)                     |
+----------------------------+                                             |  - Firebase Token Verification   |
              |                                                            |  - BOLA Ownership Guard          |
              | Firebase Client SDK                                        |  - SQL/NoSQL Injection Scanner   |
              v                                                            |  - Brute-Force & Rate Limiter    |
+----------------------------+                                             |  - Risk-Scoring Engine (0-100)   |
|  Firebase Auth &           |                                             +----------------------------------+
|  Cloud Firestore           |                                                            | HTTP (POST /predict)
|  (Hardened Security Rules) |                                                            v
+----------------------------+                                             +----------------------------------+
                                                                           |  Python 3.11 ML Microservice     |
                                                                           |  Flask + Scikit-learn            |
                                                                           |  Isolation Forest + Joblib       |
                                                                           |  (Port 5001)                     |
                                                                           +----------------------------------+
```

---

## 5. Technology Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Main Backend:** Node.js 22, Express.js, TypeScript
- **Database & Auth:** Firebase Authentication (Google Sign-In), Cloud Firestore, Firestore Security Rules
- **Python ML Microservice:** Python 3.11, Flask, Flask-CORS, Scikit-learn (`IsolationForest`, `StandardScaler`), Pandas, NumPy, Joblib, Gunicorn

---

## 6. Module Descriptions
1. **Authentication & RBAC Module:** Validates Firebase JWT tokens on every protected route and enforces `admin` vs `user` permissions.
2. **BOLA Protection Module:** Verifies `resource.ownerId === caller.uid` on object endpoints (`/api/items/:itemId`, `/api/demo/bola`), blocking cross-user access with HTTP `403`.
3. **Injection Detection Module:** Evaluates query strings and JSON bodies against SQL tautologies, `UNION SELECT`, stacked queries, blind timing functions, and NoSQL operator payloads (`$gt`, `$ne`, `$where`).
4. **Brute-Force & Rate-Limiting Modules:** Tracks sliding-window authentication failures and request velocity per caller, enforcing temporary lockouts and HTTP `429 Too Many Requests` with `Retry-After`.
5. **Intelligent Risk-Scoring Engine:** Aggregates rule-based signals and ML anomaly outputs into a `0–100` score (`0–29 LOW`, `30–59 MEDIUM`, `60–79 HIGH`, `80–100 CRITICAL`) with factor-by-factor explanations.
6. **Python Isolation Forest ML Microservice:** Extracts 7 telemetry features (`request_frequency`, `method_code`, `endpoint_frequency`, `response_status`, `failed_request_count`, `request_size_bytes`, `timing_interval_ms`), scales them, and scores anomalies using a Joblib-persisted `IsolationForest`.

---

## 7. Cloud Firestore Database Structure
Schema blueprint is defined in `firebase-blueprint.json` and enforced by `firestore.rules`:
- `users`: User profile and RBAC role (`admin` / `user`), isolated per owner/admin.
- `admins`: Explicit admin privilege grants.
- `api_requests`: Processed API request telemetry, status code, latency, risk score, and decision.
- `threat_alerts`: Flagged threats with category, detection method, and triage status (`OPEN`, `REVIEWED`, `RESOLVED`).
- `security_logs`: Immutable append-only security audit trail.
- `demo_items`: Isolated ownership-bound resources for BOLA demonstrations.
- `ml_predictions`: 7-feature vectors and Isolation Forest prediction logs.
- `application_settings`: Admin-managed rate-limit, brute-force, and ML configuration thresholds.

---

## 8. Installation & Running Instructions

### A. Node.js Application Setup
```bash
npm install
cp .env.example .env
npm run build
npm run dev
```
The Node.js + Vite server runs on `http://localhost:3000`.

### B. Firebase Setup
1. Ensure `firebase-applet-config.json` contains your provisioned Firebase Web App config and `firestoreDatabaseId`.
2. Deploy `firestore.rules` to your Firestore database (verified with `@firebase/eslint-plugin-security-rules`).
3. Enable Google Sign-In in Firebase Authentication.

### C. Python 3.11 ML Microservice Setup (Separate Service)
```bash
cd python-ml-service
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python train_model.py
python app.py
```
- `train_model.py` generates a clearly labeled **synthetic demonstration dataset** (`dataset/synthetic_api_telemetry.csv`) and saves the trained `IsolationForest` + `StandardScaler` bundle to `models/isolation_forest_bundle.joblib`.
- `app.py` starts the Flask service on `http://127.0.0.1:5001`.
- If the Python ML service is not running, the Node.js gateway and UI display an explicit **ML Microservice Offline** status and use deterministic fallback rules without fabricating ML scores.

---

## 9. REST API Documentation
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Gateway health & Python ML connectivity check | Public |
| `GET` | `/api/auth/me` | Current authenticated user & RBAC role | Bearer JWT |
| `GET` | `/api/dashboard/summary` | Calculated 6 KPI summary metrics & recent lists | Bearer JWT |
| `GET` | `/api/dashboard/charts` | Time-series, category, risk & HTTP status distributions | Bearer JWT |
| `GET` | `/api/requests` | Filterable & paginated API request monitoring records | Bearer JWT |
| `GET` | `/api/threats` | Filterable threat intelligence alerts | Bearer JWT |
| `PATCH` | `/api/threats/:alertId` | Update alert triage state (`REVIEWED` / `RESOLVED`) | Bearer JWT |
| `GET` | `/api/security/logs` | Searchable, sortable, date-filtered audit logs | Bearer JWT |
| `GET` | `/api/analytics` | Confusion matrix, Precision, Recall, F1, FPR, latency | Bearer JWT |
| `GET` / `PUT` | `/api/settings` | Read or update (Admin only) gateway thresholds | Bearer JWT / Admin |
| `GET` | `/api/ml/status` | Probe Python ML `/health` and fetch prediction logs | Bearer JWT |
| `POST` | `/api/ml/predict` | Forward 7-feature telemetry vector to Python `/predict` | Bearer JWT |
| `POST` | `/api/ml/train` | Trigger Python `/train` model retraining | Admin |
| `POST` | `/api/demo/normal` | Execute Scenario 1: Normal API Request (`200`) | Bearer JWT |
| `POST` | `/api/demo/unauthorized` | Execute Scenario 2: Unauthorized Access (`401`) | Intentionally Unauth |
| `POST` | `/api/demo/bola` | Execute Scenario 3: BOLA Violation (`403`) | Bearer JWT |
| `POST` | `/api/demo/injection` | Execute Scenario 4: SQL/NoSQL Injection (`400`) | Bearer JWT |
| `POST` | `/api/demo/bruteforce` | Execute Scenario 5: Brute-Force Lockout (`429`) | Bearer JWT |
| `POST` | `/api/demo/rate-limit` | Execute Scenario 6: Rate-Limit Violation (`429`) | Bearer JWT |
| `POST` | `/api/demo/anomaly` | Execute Scenario 7: AI Anomaly Detection (`200` / `503`) | Bearer JWT |
| `POST` | `/api/demo/reset` | Clear only demonstration (`isDemo: true`) records | Bearer JWT |

### Python ML Microservice Endpoints (`python-ml-service/app.py`)
- `GET /health`: Returns service readiness, algorithm metadata, and training metrics.
- `POST /predict`: Accepts 7 request telemetry features and returns `isAnomaly`, `anomalyScore`, and `decisionFunctionScore`.
- `POST /train`: Retrains the Isolation Forest model on the synthetic demonstration dataset and updates the Joblib bundle.

---

## 10. Testing Procedures
1. **Authentication & RBAC:** Sign in via Google Sign-In on the Login screen; confirm standard users receive read-only access on Settings while Admins can modify thresholds.
2. **Demonstration Center Walkthrough:** Click all 7 scenario buttons sequentially and verify HTTP status codes (`200`, `401`, `403`, `400`, `429`), risk score attribution, pipeline trace, and automatic dashboard KPI/chart updates.
3. **Threat Triage & CSV/Report Export:** Mark an alert as Reviewed/Resolved in Threat Intelligence, export Security Logs to CSV, and download the Markdown Evaluation Report from Analytics & Reports.
4. **Demo Reset:** Click **Reset Demo Data** and confirm only `isDemo` events are removed while baseline records remain intact.
