# API reference — initial baseline
Local base URL: `http://localhost:3000`. JSON responses use success and data on successful decision operations; errors use success=false, message and code. Exact list envelope and validation rules must be checked against current controller.

| Method | Path | Purpose | Expected status |
|---|---|---|---|
| GET | /api/health | Health | 200 |
| GET | /api/decisions | List/filter | 200 |
| POST | /api/decisions | Create proposal | 201 |
| GET | /api/decisions/:id | Retrieve | 200 |
| PATCH | /api/decisions/:id/approve | Owner approval | 200 |

List filters demonstrated/planned: project, page, limit; maximum limit 100 per earlier test specification. Confirm other filters and pagination bounds in code. Creation must not allow client-supplied approval metadata. Approval requires `x-cpis-owner-key`; server determines approvedBy and approvedAt. Body identity is ignored.

Expected errors: 400 INVALID_ID or INVALID_PAGINATION as applicable; 401 OWNER_UNAUTHORIZED; 409 INVALID_DECISION_TRANSITION or DECISION_STATE_CONFLICT; 503 OWNER_AUTH_NOT_CONFIGURED. Not-found handling exists in initial test plan; verify exact code before documenting it as a contract.

Postman environment: baseUrl, decisionId, testDecisionId, testDecisionApprovedAt; ownerApiKey should be stored privately, preferably Vault. Never export real keys. Approval test 14 passed 6/6; tests 15 and 16 pending.
