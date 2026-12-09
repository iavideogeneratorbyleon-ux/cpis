# Project decisions — documentation register
These entries summarize agreed direction in conversation, not MongoDB approval records. Do not automatically import them as approved.

| Reference | Direction | Rationale |
|---|---|---|
| D-001 | Independent CPIS repository | Reduce coupling to Cempai.ai |
| D-002 | MongoDB database cpis with scoped credentials | Persistent memory and separation |
| D-003 | Deterministic core before Gemini | Reduce cost and unnecessary calls |
| D-004 | Separate proposal and owner approval | Prevent unauthorized critical changes |
| D-005 | Local read-only repository access first | Limit risk |
| D-006 | Feature branches; stable main after verification | Preserve verified baseline |

Observed database test: Independent CPIS architecture was initially proposed; current state needs checking. Unauthorized approval test was approved during test 14, not a real architectural decision. Future records should preserve source, rationale, impact, approval and verification separately.

## Governance and security decisions

| Reference | Direction | Rationale |
|---|---|---|
| D-007 | Transactional Governance Audit Trail | Preserve atomicity between decision approval and audit evidence |
| D-008 | Restricted Runtime Identity | Enforce database least privilege at infrastructure level |
| D-009 | Runtime and Administrative Identity Separation | Prevent operational credentials from granting administrative authority |
| D-010 | On-Demand Migration Identity | Avoid unnecessary persistent privileged credentials |
| D-011 | Explicit Collection and Index Management | Prevent automatic administrative operations during runtime startup |
| D-012 | Restricted MongoDB Network Access | Reduce unnecessary network exposure |
| D-013 | Legacy Privileged Identity Retirement | Remove obsolete broad database privileges after dependency verification |

D-007 was implemented and verified under CPIS-CHG-002.

D-008 through D-013 reflect owner-authorized decisions
and actions under CPIS-CHG-003.

D-008 and D-013 refine the original scoped credential
strategy recorded in D-002.

D-010 is an approved architectural strategy.
Its migration execution mechanism is not yet implemented.

D-011 is implemented through explicit runtime connection
configuration and restricted database permissions.

D-012 was implemented through Atlas network access
restrictions.

These entries remain documentation records.
They must not be automatically imported into MongoDB
as approved decision records.

## Identity and authorization decisions

Change: CPIS-CHG-004.
Work package: MB-007.
Date: 2026-12-09.

The following documentation entries consolidate
owner-authorized architectural decisions and
implementation choices established during MB-007.

| Reference | Direction | Rationale |
|---|---|---|
| D-014 | Incremental Identity Architecture | Establish a generalized actor contract without introducing premature identity infrastructure |
| D-015 | Runtime-Validated Authorization Context | Prevent fabricated identity objects and standalone identifiers from granting service authority |
| D-016 | Deterministic Permission Registry | Make role and permission evaluation explicit, predictable and independent of an LLM |
| D-017 | Default Deny Authorization | Reject authority that has not been explicitly established |
| D-018 | Independent Service-Level Authorization | Prevent HTTP middleware from becoming the sole authorization boundary |
| D-019 | Authentication for All Decision Operations | Prevent unauthenticated decision reads, creation and approval |
| D-020 | Trusted Identity Attribution | Derive proposer and approver attribution from authenticated identity |
| D-021 | Historical Decision Compatibility | Preserve historical records without fabricating missing identity information |
| D-022 | Request-Scoped Context Lifecycle | Limit the lifetime of HTTP authorization contexts and isolate independent requests |
| D-023 | Separation of Authorization Responsibilities | Keep authentication, permissions, scope, approvals and domain governance independently enforceable |

### D-014 - Incremental Identity Architecture

Approved direction:

Use a generalized identity contract supporting human,
agent and system actor types.

Implementation:

ActorIdentity defines actorId, actorType, roles
and status.

Only the configured human Project Owner currently
has operational authentication.

Persistent identity management and operational
agent authentication remain future capabilities.

No new identity collection, authentication
dependency or token infrastructure was introduced.

Status: Implemented within the MB-007 scope.

### D-015 - Runtime-Validated Authorization Context

Approved direction:

Protected services must receive a trusted
AuthorizationContext rather than a standalone
actor identifier.

Implementation:

Owner authentication issues an opaque context
associated with a trusted identity through a
private in-memory WeakMap.

The context, identity and assigned role array
are frozen.

Fabricated, copied, missing and invalidated
contexts cannot grant authority.

Limitation:

This mechanism is not a security sandbox against
arbitrary code executing inside the same process.

Status: Implemented and verified.

### D-016 - Deterministic Permission Registry

Approved direction:

Use explicit role-to-permission assignments
without wildcard permissions or implicit
role inheritance.

Implemented permissions:

- decision:read
- decision:create
- decision:approve

Implemented roles:

- project_owner
- decision_contributor
- decision_observer

Contributor and observer roles do not yet have
operational authentication credentials.

Status: Implemented and deterministically verified.

### D-017 - Default Deny Authorization

Approved direction:

Authority must be explicitly established.

Untrusted contexts, inactive identities, unknown
roles and unknown permissions cannot grant
authorization.

Untrusted contexts return OWNER_UNAUTHORIZED.

Trusted identities without the required permission
return PERMISSION_DENIED.

Status: Implemented and deterministically verified.

Limitation:

HTTP verification with operational contributor
or observer credentials remains unavailable.

### D-018 - Independent Service-Level Authorization

Approved direction:

Protected services must independently enforce
their required permissions before persistence
access.

Implemented operations:

- createDecision
- getDecisionById
- getDecisions
- approveDecision

The authorization context is required even when
the service is called outside the HTTP controller.

Repository operations remain internal persistence
operations, not unrestricted agent tools.

Status: Implemented and verified.

### D-019 - Authentication for All Decision Operations

Approved direction:

Require authentication for all four implemented
decision endpoints.

The health endpoint remains public.

Existing endpoint paths and successful HTTP
status codes are preserved.

Unauthenticated decision reads and creation
are no longer permitted.

Status: Implemented and verified.

### D-020 - Trusted Identity Attribution

Approved direction:

New decision proposals must identify their
authenticated proposer.

Implementation:

proposedBy is derived from the trusted actor
identity.

approvedBy and governance event actorId are
derived from the authenticated approving actor.

Client-supplied identity fields do not establish
trusted attribution.

The existing source field remains descriptive
provenance, not authentication evidence.

Status: Implemented and verified.

### D-021 - Historical Decision Compatibility

Approved direction:

Introduce proposedBy without invalidating
historical decision documents.

Implementation:

proposedBy is optional at the Mongoose schema
level but required for new application-created
decisions.

The field has no default value.

Historical documents without proposedBy remain
readable.

No historical identity backfill was performed.

Mongoose immutability is an application-level
constraint, not absolute database immutability.

Status: Implemented and verified.

### D-022 - Request-Scoped Context Lifecycle

Implementation choice within the approved trusted
authorization context architecture:

Create an independent context for each authenticated
HTTP request.

Invalidate the context and remove authorization
locals when the response finishes or closes.

Independent contexts remain isolated.

Verification:

Deterministic middleware tests exercised simulated
finish and close events.

Limitation:

Context invalidation does not guarantee cancellation
of an operation already executing.

Immediate revocation remains pending under MB-010.

Status: Implemented and verified within the tested
middleware lifecycle scenarios.

### D-023 - Separation of Authorization Responsibilities

Approved direction:

Keep the following responsibilities independent:

- Authentication.
- Granular permission authorization.
- Project scope authorization.
- Persistent action approval.
- Domain governance.

MB-007 implements the identity and granular
permission foundation.

MB-008 will address scope authorization.

MB-009 will address persistent action approvals.

MB-010 will address revocation and stop mechanisms.

An authenticated identity or granted permission
must not be interpreted as unrestricted authority.

Status: Partially implemented architectural
direction. Remaining capabilities are planned.

### Decision register boundaries

D-014 through D-023 are documentation records
of established architectural direction and
implementation choices.

They are not MongoDB approval records.

They must not be automatically imported into
MongoDB as approved decisions.

Technical verification does not replace formal
work package closure.

Formal MB-007 closure remains subject to
documentation review and authorized repository
operations.

Evidence:

- [System Architecture](../architecture/01-SYSTEM-ARCHITECTURE.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Identity and Authorization Verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
