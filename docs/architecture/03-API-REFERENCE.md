# API Reference

## Current implementation

Change: CPIS-CHG-004.
Work package: MB-007.
Phase: 01 - Core & Governance Foundation.

Local base URL:

http://localhost:3000

The current API supports deterministic project
decision management and transactional approval.

This reference describes the implemented local
development API, not a production-ready public API.

## Authentication

All decision endpoints require owner authentication.

Required HTTP header:

x-cpis-owner-key

The credential is configured through:

- CPIS_OWNER_ID
- CPIS_OWNER_API_KEY

The owner credential must contain 64 lowercase
hexadecimal characters.

Never include real credentials in documentation,
request examples, exported collections, source code,
agent memory or LLM context.

The health endpoint remains public.

## Endpoint and permission matrix

| Method | Path | Required permission | Success |
|---|---|---|---|
| GET | /api/health | Public | 200 |
| GET | /api/decisions | decision:read | 200 |
| GET | /api/decisions/:id | decision:read | 200 |
| POST | /api/decisions | decision:create | 201 |
| PATCH | /api/decisions/:id/approve | decision:approve | 200 |

Authentication is required for all four decision
operations.

Authorization is enforced independently at the
service level.

## Role and permission matrix

| Permission | project_owner | decision_contributor | decision_observer |
|---|---|---|---|
| decision:read | Allow | Allow | Allow |
| decision:create | Allow | Allow | Deny |
| decision:approve | Allow | Deny | Deny |

Only project_owner currently has an operational
authentication mechanism.

Contributor and observer permissions are defined
and verified through deterministic tests.

Operational credentials for these roles have not
been implemented.

Project scope enforcement remains pending under
MB-008.

A project filter is not an authorization boundary.

## GET /api/health

Purpose: verify API availability.

Authentication: not required.

Success status: 200.

Response:

```json
{
  "success": true,
  "message": "CPIS API is running",
  "service": "CPIS Backend",
  "status": "healthy"
}
```

This endpoint does not independently perform a
database connectivity check for every request.

## POST /api/decisions

Purpose: create a decision proposal.

Required permission: decision:create.

Success status: 201.

### Request fields

| Field | Type | Required |
|---|---|---|
| project | string | Yes |
| module | string | Yes |
| title | string | Yes |
| description | string | Yes |
| rationale | string | Yes |
| category | DecisionCategory | Yes |
| impact | ImpactLevel | Yes |
| source | string | Yes |
| tags | string[] | No |

### Example request

```json
{
  "project": "cpis-test",
  "module": "governance",
  "title": "Example decision proposal",
  "description": "Example implementation proposal",
  "rationale": "Document the reason for the proposal",
  "category": "architecture",
  "impact": "medium",
  "source": "Documentation example",
  "tags": ["example", "governance"]
}
```

This example is illustrative and does not authorize
creation of a database record.

### Validation and normalization

Required string fields must be non-empty after
trimming whitespace.

Category and impact must match their defined
enumerations.

When supplied, tags must be an array of strings.

Tags are trimmed, empty values are removed and
duplicates are eliminated.

The default tags value is an empty array.

### Server-controlled fields

The initial decision status is proposed.

The application derives proposedBy from the trusted
authenticated actor identity.

Client-supplied proposedBy, approvedBy, approvedAt,
status and other fields outside the explicitly
selected creation input do not control persistence.

The source field is descriptive provenance supplied
by the client. It is not authentication evidence.

Approval metadata initially defaults to null.

### Success response

The response contains:

- success: true.
- data: the persisted decision document.

New decisions include proposedBy.

## GET /api/decisions

Purpose: list and filter project decisions.

Required permission: decision:read.

Success status: 200.

### Query parameters

| Parameter | Type | Default |
|---|---|---|
| project | string | None |
| module | string | None |
| category | DecisionCategory | None |
| status | DecisionStatus | None |
| impact | ImpactLevel | None |
| tags | Comma-separated string | None |
| page | Positive integer | 1 |
| limit | Positive integer | 20 |

HTTP pagination bounds:

- page: 1 through 10000.
- limit: 1 through 100.

Provided query values must be non-empty strings.

Enum filters must match their defined values.

Pagination values must contain decimal digits and
represent safe integers within the accepted bounds.

Invalid query types or empty query strings return
INVALID_QUERY.

Invalid numeric pagination values return
INVALID_PAGINATION.

### Filtering behavior

Project, module, category, status and impact filters
use exact matching after query string trimming.

Tags are split by commas, trimmed and empty values
are removed.

The repository uses MongoDB $all for non-empty
tag filters.

All requested tags must be present in a matching
decision.

Different supplied filters are combined.

A project filter does not restrict the authenticated
actor's authorization scope.

### Sorting

Decisions are sorted by:

1. createdAt descending.
2. _id descending.

### Example request path

/api/decisions?project=cpis-test&status=approved&page=1&limit=20

### Success response structure

Illustrative empty result:

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Pagination fields:

- page: current page.
- limit: requested page size.
- total: number of matching documents.
- totalPages: Math.ceil(total / limit).

An empty result is a successful response.

The document query and count are executed through
separate database operations. They do not provide
a guaranteed shared snapshot under concurrent writes.

## GET /api/decisions/:id

Purpose: retrieve a decision by identifier.

Required permission: decision:read.

Success status: 200.

The HTTP identifier must contain exactly 24
hexadecimal characters.

Invalid identifiers return INVALID_ID.

A valid identifier without a matching document
returns DECISION_NOT_FOUND.

Success response:

- success: true.
- data: the retrieved decision document.

Historical decisions without proposedBy remain
readable.

The application does not fabricate a historical
proposer identity.

## PATCH /api/decisions/:id/approve

Purpose: approve an existing proposed decision.

Required permission: decision:approve.

Success status: 200.

The HTTP identifier must contain exactly 24
hexadecimal characters.

No request body is required.

Client-supplied approval identity fields do not
determine the approving actor.

The authenticated actor identity determines
approvedBy and the governance event actorId.

The server generates approvedAt.

### Transactional behavior

The approval service:

1. Validates the trusted authorization context
   and required permission.
2. Starts a Mongoose session.
3. Reads the decision within the transaction.
4. Validates the decision state transition.
5. Conditionally updates the proposed decision.
6. Creates the decision_approved governance event.
7. Returns the approved decision.
8. Ends the session in finally.

The decision update and event insertion use the
same transaction.

The governance event timestamp matches approvedAt.

The existing proposedBy value is preserved.

Repeated approval of an approved decision is
rejected.

A concurrent state conflict may return
DECISION_STATE_CONFLICT.

Unknown transaction commit outcomes require
reconciliation.

Success response:

- success: true.
- data: the approved decision document.

## Enumerations

### DecisionCategory

- technical
- architecture
- business
- product
- security
- design
- operational

### DecisionStatus

- proposed
- approved
- deprecated
- rejected

### ImpactLevel

- low
- medium
- high

## Decision transition policy

| Current status | Allowed next statuses |
|---|---|
| proposed | approved, rejected |
| approved | deprecated |
| rejected | None |
| deprecated | None |

Only proposed to approved currently has an
implemented HTTP transition endpoint.

Rejection and deprecation are defined in the
domain policy but do not have implemented
HTTP endpoints.

The domain transition policy is independent of
actor authorization.

## Internal service contracts

The protected decision service operations are:

```typescript
createDecision(
  data: CreateProjectDecisionInput,
  context: AuthorizationContext
)

getDecisionById(
  id: string,
  context: AuthorizationContext
)

getDecisions(
  context: AuthorizationContext,
  filters: ProjectDecisionFilters = {},
  pagination: ProjectDecisionPagination = {}
)

approveDecision(
  id: string,
  context: AuthorizationContext
)
```

These signatures describe internal TypeScript
operations, not HTTP request payloads.

AuthorizationContext is issued by trusted
authentication logic.

It must not be constructed from client-supplied
identity objects.

Direct service consumers must provide a valid
authorization context.

Service authorization occurs before persistence
access.

Repository operations are internal persistence
operations, not authorized public agent tools.

## Error response contract

Application errors use:

```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE"
}
```

### Error codes

| HTTP status | Code | Condition |
|---|---|---|
| 400 | VALIDATION_ERROR | Missing or invalid required decision data |
| 400 | INVALID_CATEGORY | Unsupported decision category |
| 400 | INVALID_IMPACT | Unsupported impact level |
| 400 | INVALID_TAGS | Tags are not an array of strings |
| 400 | INVALID_ID | Invalid decision identifier |
| 400 | INVALID_QUERY | Invalid query parameter or enum filter |
| 400 | INVALID_PAGINATION | Invalid numeric pagination value |
| 400 | INVALID_JSON | Malformed JSON body |
| 401 | OWNER_UNAUTHORIZED | Missing or invalid credentials or untrusted context |
| 403 | PERMISSION_DENIED | Trusted identity lacks required permission |
| 404 | DECISION_NOT_FOUND | Decision does not exist |
| 409 | INVALID_DECISION_TRANSITION | Requested transition is not allowed |
| 409 | DECISION_STATE_CONFLICT | Decision state changed during approval |
| 500 | INTERNAL_ERROR | Unexpected application error |
| 503 | OWNER_AUTH_NOT_CONFIGURED | Invalid or missing owner authentication configuration |

Error message text may depend on the validation
failure.

The error code is the preferred programmatic
classification.

PERMISSION_DENIED is an implemented authorization
contract.

Its policy behavior was verified through
deterministic tests. Real HTTP requests using
contributor or observer credentials have not
been verified because those credentials are not
implemented.

Unexpected application errors return a generic
message rather than internal exception details.

This table documents application error contracts,
not every possible Express, network or database
failure response.

## Postman configuration

Existing environment variables include:

- baseUrl
- decisionId
- testDecisionId
- testDecisionApprovedAt

Store ownerApiKey privately, preferably in
Postman Vault.

Use the exact configured localhost domain when
applying Vault domain restrictions.

Never export real credentials.

After changing runtime credentials, restart the
backend before verification.

Confirm which credential is attached to a request
before executing a negative authorization test.

## Verification references

- [Transactional Governance Verification](../testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md)
- [Security Verification](../testing/02-SECURITY-VERIFICATION.md)
- [Identity and Authorization Verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)

## Operational boundaries

The current API is intended for local development.

The identity and authorization implementation
does not yet provide:

- Operational agent authentication.
- Persistent identity management.
- Project scope enforcement.
- Persistent action approvals.
- Immediate revocation.
- Emergency stop mechanisms.

No unrestricted repository or database access
is authorized for future agents.

No additional endpoint is implied by the internal
service or domain policy definitions.

No paid Gemini execution is authorized by this
document.

Formal MB-007 closure remains subject to
documentation verification and authorized
repository operations.
