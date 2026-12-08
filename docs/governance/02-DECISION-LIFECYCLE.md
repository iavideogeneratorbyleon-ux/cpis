# Decision lifecycle
Initial state: proposed. Allowed transitions: proposed -> approved, proposed -> rejected, approved -> deprecated. Rejected and deprecated are terminal under the current policy design. Reconsideration should create a new proposal, preserving history.

Implemented operation: approval only. Authorization middleware resolves owner identity; service checks transition; repository updates atomically only if status remains proposed. Repeated approval should return 409 without overwriting original metadata. Rejection and deprecation endpoints are planned.

Approval is not verification of implementation. CPIS-CHG-002 implements transactional approval and audit event creation. The read, conditional update and event insertion share one session. The event records project, decisionId, action, fromStatus, toStatus, actorId, occurredAt and metadata. `occurredAt` equals `approvedAt`; metadata is currently empty. A separate event reason is not implemented.

A controlled failure before event insertion rolls back the approval. Repeated or competing approvals are rejected without duplicate events in the verified scenarios. Unknown commit outcomes must be reconciled rather than assumed to be rolled back. Rejection and deprecation audit flows remain planned. Do not backfill invented historical events. See [verification evidence](../testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md).
