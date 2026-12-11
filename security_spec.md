# Firestore Security Specification

## 1. Data Invariants
1. **Identity & Role Integrity**: Regular users cannot self-assign `role: "admin"` on `users/{userId}` creation or escalate `role` during updates. Only verified bootstrapped or granted admins can modify roles or write to `admins/{userId}`.
2. **PII Isolation**: User documents (`users/{userId}`) containing email addresses are readable and writable only by the document owner or a verified admin.
3. **Ownership Enforcement**: `api_requests`, `threat_alerts`, `security_logs`, `demo_items`, and `ml_predictions` require `ownerId == request.auth.uid` on creation and prevent `ownerId` reassignment on updates.
4. **Immutable Audit Trail**: `security_logs` are append-only (updates forbidden) and `createdAt` timestamps are strictly pinned to `request.time`.
5. **Terminal State Locking**: Non-admin users cannot reopen or modify `threat_alerts` once `status == "RESOLVED"`.
6. **Admin-Only Configuration**: `application_settings/global` can only be created or updated by verified admins.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Role Self-Escalation on Create**: Non-admin creates `/users/uid123` with `{ role: "admin" }`.
2. **Role Self-Escalation on Update**: Non-admin updates `/users/uid123` changing `{ role: "admin" }`.
3. **Shadow Ghost Field Injection**: User creates `/api_requests/req_1` with extra unexpected key `{ bypassRule: true }`.
4. **Cross-User PII Read**: Non-admin attempts `get` on `/users/otherUid`.
5. **Client Timestamp Forgery**: User creates `/security_logs/log_1` with backdated `createdAt` != `request.time`.
6. **ID Poisoning**: User writes `/threat_alerts/` with 500-character or slash-containing ID.
7. **Owner Spoofing on Create**: User creates `/demo_items/item_1` with `ownerId: "victim_uid"`.
8. **Owner Mutation on Update**: User updates `/demo_items/item_1` changing `ownerId` to another user.
9. **Audit Log Tampering**: Non-admin or admin attempts `update` on `/security_logs/log_1`.
10. **Resolved Alert Tampering**: Non-admin attempts to update `/threat_alerts/alert_1` whose `status == "RESOLVED"`.
11. **Non-Admin Settings Override**: Standard user updates `/application_settings/global` to disable `injectionBlockingEnabled`.
12. **Unverified Email Bypass**: Token with `email_verified: false` (even matching admin email) attempts write/admin read.
