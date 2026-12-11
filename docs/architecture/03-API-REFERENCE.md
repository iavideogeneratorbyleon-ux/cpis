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

## Scope-aware API contracts - CPIS-CHG-005

Date: 2026-12-09.
Work package: MB-008.
Phase: 01 - Core & Governance Foundation.
Documentation authorization: DOC-AUTH-001.

Technical implementation: Complete.
Technical verification: Passed.
Formal work package closure: Pending.

This update supersedes earlier statements
identifying project and module scope authorization
as unimplemented.

Earlier endpoint descriptions remain applicable
except where explicitly extended by this section.

Historical API documentation remains preserved.

### Public contract continuity

MB-008 extends authorization behavior without
introducing new HTTP endpoint paths.

The existing local base URL remains:

http://localhost:3000

The existing authentication header remains:

x-cpis-owner-key

The existing request fields, response envelopes,
HTTP methods and public service signatures
remain unchanged.

SCOPE_DENIED is the additional application
error contract introduced by MB-008.

The API remains intended for local development.

### Endpoint authorization matrix

| Method | Path | Permission | Scope requirement | Success |
|---|---|---|---|---|
| GET | /api/health | Public | None | 200 |
| GET | /api/decisions | decision:read | Authorized collection | 200 |
| GET | /api/decisions/:id | decision:read | Authorized resource | 200 |
| POST | /api/decisions | decision:create | Authorized creation boundary | 201 |
| PATCH | /api/decisions/:id/approve | decision:approve | Authorized transactional resource | 200 |

All four decision operations require
authentication, the required action permission
and valid trusted scope authority.

The health endpoint remains public.

The health endpoint does not independently
perform a database connectivity check for
every request.

### Authentication and trusted scope

The existing Project Owner authentication
mechanism remains applicable.

The configured Project Owner receives an
explicit frozen global scope assignment
during successful authentication.

The current scope levels are:

- global
- project
- module

Project scope authorizes one exact project.

Module scope authorizes one exact project
and module pair.

Global scope authorizes valid resources
across projects and modules.

Global scope does not bypass resource
identifier validation.

Scope grants are trusted internal
authorization data.

They are not HTTP request parameters.

Client-supplied project and module fields
identify requested resources and filters.

They do not establish authorization grants.

No HTTP endpoint for assigning or modifying
scope grants was introduced.

Only the configured Project Owner currently
has operational authentication.

Contributor and observer permissions remain
defined and independently verified through
deterministic tests.

Operational credentials for restricted
actors have not been implemented.

### POST /api/decisions - Scope enforcement

Required permission: decision:create.

Success status: 201.

The existing CreateProjectDecisionInput
contract remains unchanged.

The required project and module fields
identify the requested resource boundary.

The protected service validates the required
permission and resolves trusted scope grants.

The requested project and module values
are normalized through the existing
creation contract.

The normalized resource boundary must
be authorized before repository creation.

Creation outside authorized scope returns:

- HTTP status: 403.
- Error code: SCOPE_DENIED.

Missing or invalid trusted scope authority
also returns SCOPE_DENIED after applicable
identity and permission validation.

Unauthorized creation must not reach
repository persistence.

The initial status remains proposed.

The proposedBy value is derived from the
trusted authenticated actor.

Client-supplied identity or authorization
fields do not establish actor authority.

The existing success response remains:

- success: true.
- data: the persisted decision document.

No additional request field is required
for scope authorization.

### GET /api/decisions - Scope enforcement

Required permission: decision:read.

Success status: 200.

The existing query parameters remain:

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

Existing HTTP pagination bounds remain:

- page: 1 through 10000.
- limit: 1 through 100.

The existing controller validation and
normalization contracts remain applicable.

Project and module filters are request
constraints, not authorization assignments.

The repository intersects requested filters
with the authorized resource predicate.

A request without project or module filters
remains constrained by trusted scope grants.

A valid filter cannot expand the actor's
authorized resource boundary.

Project and module identifiers use exact
case-sensitive matching.

Multiple scope grants represent a union
of authorized resource boundaries.

Project and module pairs remain associated
during scope query construction.

Collection retrieval and count operations
use the same authorization and filter
predicate.

The existing sorting order remains:

1. createdAt descending.
2. _id descending.

Non-empty tag filters continue to use
MongoDB $all matching.

The existing response structure remains:

- success: true.
- data: authorized matching decisions.
- pagination.page.
- pagination.limit.
- pagination.total.
- pagination.totalPages.

Pagination total represents the number
of authorized matching documents.

Pagination totalPages remains calculated
using Math.ceil(total / limit).

A valid filter with no authorized matching
resources returns HTTP 200.

The result contains an empty data array,
total equal to zero and totalPages equal
to zero.

A requested page beyond the available
matching pages can return an empty data
array while retaining nonzero total and
totalPages values.

Collection retrieval and count operations
remain separate database operations.

A shared concurrent database snapshot
is not guaranteed.

### Illustrative collection scope scenarios

The following scenarios describe controlled
restricted-scope behavior.

They are not executable restricted actor
HTTP examples.

Assumed trusted grant:

- level: module.
- project: cpis-test.
- module: governance.

| Requested filter | Authorized result boundary |
|---|---|
| No project or module filter | cpis-test/governance only |
| project=cpis-test | cpis-test/governance only |
| module=governance | cpis-test/governance only |
| project=cpis | Empty result |
| module=architecture | Empty result |
| project=cpis-security-test | Empty result |

Other valid filters further constrain
the authorized result boundary.

These examples do not guarantee that
matching documents exist.

Restricted scope assignments were exercised
through controlled service and repository
verification contexts.

Operational restricted actor HTTP
authentication remains unimplemented.

### GET /api/decisions/:id - Scope enforcement

Required permission: decision:read.

Success status: 200.

The existing identifier validation remains
applicable.

The requested decision identifier is
intersected with the authorized resource
predicate.

An existing decision outside authorized
scope must not be returned.

After applicable authorization prerequisites
and identifier validation, both an absent
decision and an inaccessible decision return:

- HTTP status: 404.
- Error code: DECISION_NOT_FOUND.

The equivalent error semantics reduce
direct resource existence disclosure.

They do not establish protection against
every possible side channel.

The existing success response remains:

- success: true.
- data: the retrieved decision document.

Historical decisions without proposedBy
remain readable when otherwise accessible.

No historical proposer identity is fabricated.

### PATCH /api/decisions/:id/approve - Scope enforcement

Required permission: decision:approve.

Success status: 200.

The existing identifier validation remains
applicable.

No request body is required.

Client-supplied approval identity or scope
fields do not establish authorization.

The approval service:

1. Validates the required action permission.
2. Resolves trusted scope authority.
3. Starts a Mongoose session.
4. Reevaluates permission and trusted scope
   inside the transaction callback.
5. Retrieves the decision using the
   authorized resource predicate.
6. Validates the decision state transition.
7. Conditionally updates the decision using
   its identifier, proposed status and
   authorized resource predicate.
8. Creates the decision_approved governance
   event in the same transaction.
9. Returns the approved decision.
10. Ends the session in finally.

An absent or inaccessible decision returns
DECISION_NOT_FOUND after applicable
authorization prerequisites.

An invalid transition on an accessible
decision returns INVALID_DECISION_TRANSITION.

A conditional update conflict can return
DECISION_STATE_CONFLICT.

The approval update preserves the existing
project and module resource boundary.

The authenticated actor determines approvedBy
and the governance event actorId.

The server generates approvedAt.

The governance event timestamp matches
approvedAt.

The existing proposedBy value is preserved.

The decision update and governance event
insertion remain part of the same transaction.

Unknown transaction commit outcomes require
reconciliation.

The existing success response remains:

- success: true.
- data: the approved decision document.

Authorization reevaluation during transaction
callback retry was verified through simulation.

An actual MongoDB driver-triggered retry
with changing authority was not demonstrated.

### Scope-aware error contracts

The existing application error response
envelope remains unchanged:

- success: false.
- message: application error description.
- code: application error classification.

| HTTP status | Code | Scope-aware condition |
|---|---|---|
| 401 | OWNER_UNAUTHORIZED | Missing or invalid credentials or untrusted authorization context |
| 403 | PERMISSION_DENIED | Required action permission is not established |
| 403 | SCOPE_DENIED | Trusted scope authority is missing or invalid, or creation is outside authorized scope |
| 404 | DECISION_NOT_FOUND | Individual decision is absent or outside authorized scope |
| 409 | INVALID_DECISION_TRANSITION | Requested transition is not allowed for an accessible decision |
| 409 | DECISION_STATE_CONFLICT | Conditional approval update does not match required state and scope |
| 503 | OWNER_AUTH_NOT_CONFIGURED | Invalid or missing owner authentication configuration |

The existing 400 validation errors and
500 INTERNAL_ERROR contract remain applicable.

Error precedence depends on the applicable
authentication, authorization and validation
sequence.

SCOPE_DENIED does not replace
PERMISSION_DENIED.

DECISION_NOT_FOUND does not imply that
a requested identifier is absent from
the database.

A valid collection request with no
authorized matching resources is not
an authorization error.

The error code remains the preferred
programmatic classification.

No new response envelope was introduced.

### Public service contract continuity

The existing protected service signatures
remain unchanged.

| Operation | Parameters |
|---|---|
| createDecision | data, context |
| getDecisionById | id, context |
| getDecisions | context, filters, pagination |
| approveDecision | id, context |

Existing parameter types and default
values remain applicable.

AuthorizationContext remains a trusted
runtime context.

Direct service consumers must provide
a valid trusted authorization context.

Scope grants are resolved internally
from that context.

Direct service consumers do not establish
scope authority by supplying arbitrary
scope grant objects.

### Internal repository contracts

Protected repository retrieval and
approval contracts now require scope grants.

| Operation | Parameters |
|---|---|
| findById | id, grants, session? |
| findAll | grants, filters, pagination |
| approve | id, approvedBy, grants, session |

The findAll filters and pagination
parameters retain their empty-object
defaults.

The findById session parameter remains
optional.

The approve operation requires an active
transaction session.

The repository create contract remains
unchanged.

The repository uses explicit resource
predicates for protected retrieval,
counting and conditional approval.

Scope-constrained queries use simple
collation for exact matching.

Repository operations remain internal
persistence contracts.

They are not new HTTP endpoints or
authorized public agent tools.

### Postman operational continuity

Existing Postman environment variables
and private credential handling remain
applicable.

The existing authentication header
must continue to use the configured
private owner credential.

The recorded verification requests used:

x-cpis-owner-key: {{vault:ownerApiKey}}

No real credential values are included
in this document.

The MB-008 restart and persistence
verification used four authenticated
individual decision retrieval requests.

The requests recovered selected scope
approval, rollback, concurrency and
protected historical architecture records.

All four requests returned HTTP 200.

The combined authenticated API recovery
completed 47/47 acceptance criteria.

The recorded recovery used the configured
Project Owner with explicit global scope.

It does not establish restricted actor
HTTP authentication.

No additional persistent test operation
is authorized by these examples.

### Verification and operational limitations

Stage 06 completed 259/259 reported
principal acceptance criteria.

Stage 07 completed 297/297 reported
principal acceptance criteria.

The combined 556/556 aggregate includes
automated assertions and manual criteria.

It does not represent 556 independent
automated test cases.

Restricted scope behavior was verified
through deterministic tests and controlled
service and repository scenarios.

Operational restricted actor HTTP
authentication remains unimplemented.

Post-restart API recovery verified
selected records, not complete database
integrity.

The current API does not establish:

- Persistent identity management.
- Operational agent authentication.
- Persistent scope assignment management.
- Organization or department scope enforcement.
- Persistent action approvals.
- Immediate revocation.
- Emergency stop mechanisms.
- Cancellation of already executing operations.
- Production security certification.

Rejection and deprecation remain defined
domain transitions without implemented
HTTP transition endpoints.

No database schema migration or new
software dependency was introduced.

No paid Gemini execution was introduced.

### Supporting references

Architectural decisions:

D-024 through D-032.

Operational experiences:

E-028 through E-040.

Related documentation:

- [System Architecture](01-SYSTEM-ARCHITECTURE.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Project Decisions](../memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](../memory/02-PROJECT-EXPERIENCES.md)
- [Migration Backlog](../roadmap/02-MIGRATION-BACKLOG.md)

The dedicated MB-008 verification document
remains a planned Stage 08 deliverable.

Formal MB-008 closure remains subject to
documentation review and authorized
repository operations.
