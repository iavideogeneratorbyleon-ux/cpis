# Decision lifecycle
Initial state: proposed. Allowed transitions: proposed -> approved, proposed -> rejected, approved -> deprecated. Rejected and deprecated are terminal under the current policy design. Reconsideration should create a new proposal, preserving history.

Implemented operation: approval only. Authorization middleware resolves owner identity; service checks transition; repository updates atomically only if status remains proposed. Repeated approval should return 409 without overwriting original metadata. Rejection and deprecation endpoints are planned.

Approval is not verification of implementation. Future audit events should record decision ID, prior/new state, actor, timestamp and reason. Audit consistency, event schema and transaction approach remain design decisions. Do not backfill invented historical events.
