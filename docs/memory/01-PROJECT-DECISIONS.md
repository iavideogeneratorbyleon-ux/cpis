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

## Scope authorization decisions

Change: CPIS-CHG-005.
Work package: MB-008.
Date: 2026-12-09.
Documentation authorization: DOC-AUTH-001.

The following entries consolidate owner-approved
architectural direction and implementation choices
established during MB-008.

They extend the identity and permission foundation
introduced by MB-007.

| Reference | Direction | Rationale |
|---|---|---|
| D-024 | Incremental Scope Architecture | Establish resource boundaries without premature organizational infrastructure |
| D-025 | Explicit and Trusted Scope Assignment | Prevent implicit authority and self-assigned scope |
| D-026 | Independent Permission and Scope Enforcement | Require both action permission and resource authorization |
| D-027 | Deterministic Scope Evaluation | Provide predictable, fail-closed resource authorization |
| D-028 | Resource Boundary Integrity | Preserve the project and module boundaries of protected decisions |
| D-029 | Scope-Constrained Repository Queries | Prevent unauthorized retrieval and disclosure through query results or counts |
| D-030 | Transactional Scope Enforcement | Preserve resource authorization throughout transactional approval |
| D-031 | Scope-Aware Error Semantics | Reject unauthorized access without unnecessarily exposing resource existence |
| D-032 | Incremental Scope Extensibility | Support future authorization dimensions without premature implementation |

### D-024 - Incremental Scope Architecture

Approved direction:

Introduce scope authorization incrementally using
the existing project and module resource fields.

The approved scope levels are:

- global
- project
- module

A module scope identifies a module within a
specific project.

A module is not equivalent to an organizational
department.

Implementation:

ScopeGrant defines a discriminated union supporting:

- Global scope.
- Project-specific scope.
- Project-and-module-specific scope.

ResourceScope represents the project and module
boundary of a protected decision.

No new organizational hierarchy, project registry,
identity collection or database schema was introduced.

Rationale:

Establish enforceable resource boundaries using
existing application contracts before introducing
additional organizational infrastructure.

Evidence:

Stage 06 positive and negative scope verification
and Stage 07 regression verification.

Status: Implemented and verified within MB-008.

### D-025 - Explicit and Trusted Scope Assignment

Approved direction:

Scope grants must be explicitly assigned through
trusted server-side authorization mechanisms.

A role or permission must not implicitly establish
global or resource-specific scope.

An actor must not grant or expand its own scope.

Implementation:

Trusted scope assignments are maintained separately
from actor identity in a private in-memory WeakMap
associated with trusted authorization contexts.

The configured Project Owner receives an explicit,
frozen global scope assignment during authentication.

Context invalidation removes both trusted identity
and trusted scope associations.

Client-supplied project and module values identify
requested resources, not authorization grants.

Rationale:

Prevent fabricated scope objects, client-controlled
resource identifiers and implicit role authority
from granting unauthorized resource access.

Limitations:

Only the configured human Project Owner currently
has operational authentication.

Restricted scope assignments were exercised through
deterministic tests and controlled verification
contexts.

Persistent scope assignment management and
operational restricted actor authentication
remain future capabilities.

The mechanism is not a sandbox against arbitrary
code executing inside the server process.

Status: Implemented and verified within the
declared scope.

### D-026 - Independent Permission and Scope Enforcement

Approved direction:

Authentication, action permission and resource
scope must be evaluated independently.

Authorization requires a trusted active identity,
the required permission and applicable scope.

A valid scope does not grant a missing permission.

A valid permission does not grant unrestricted
resource access.

Implementation:

Protected decision services independently enforce
permissions and trusted scope assignments.

Scope-constrained repository operations provide
an additional resource authorization boundary.

The existing public service signatures and HTTP
endpoint paths remain unchanged.

Rationale:

Prevent authentication or granular permissions
from becoming substitutes for resource-level
authorization.

This decision extends D-018 and advances the
architectural separation established by D-023.

Evidence:

Deterministic authorization verification,
service-level scope verification and controlled
repository verification.

Status: Implemented and verified.

### D-027 - Deterministic Scope Evaluation

Approved direction:

Scope evaluation must be deterministic and
fail closed when authority cannot be established.

Implementation:

The scope registry validates supported grant
structures and resource identifiers.

Project and module identifiers use exact,
case-sensitive matching.

Resource identifiers must be non-empty,
properly normalized and free of wildcard markers.

Invalid or empty grant collections cannot
establish resource authority.

A malformed grant invalidates the supplied
grant collection, including collections containing
an otherwise valid global grant.

Multiple valid grants represent a union of
authorized resource boundaries.

Project-and-module pairs must remain associated.
Independent project and module lists must not
produce unintended cross-product authorization.

Global scope is explicit and does not bypass
resource identifier validation.

Rationale:

Prevent ambiguous, malformed or overly broad
scope evaluation.

Evidence:

Deterministic scope verification and controlled
repository and service verification.

Status: Implemented and verified within the
tested scenarios.

### D-028 - Resource Boundary Integrity

Approved direction:

The project and module fields define the resource
boundary of a protected decision.

A decision creation request must be authorized
against its normalized project and module values
before persistence.

Existing decision operations must not silently
change the resource boundary.

Implementation:

Decision creation validates the requested resource
against trusted scope grants.

Approval updates preserve the existing project
and module fields.

No resource relocation endpoint or schema
migration was introduced.

Rationale:

Prevent authorized operations from becoming
mechanisms for moving protected resources into
or outside an actor's authorized scope.

Limitations:

This is an application-level boundary.

Absolute database immutability of project and
module fields is not established by MB-008.

Direct privileged database access remains outside
the protection provided by application services.

Status: Implemented within the existing
decision operation contracts.

### D-029 - Scope-Constrained Repository Queries

Approved direction:

Resource authorization must constrain database
queries rather than relying exclusively on
post-retrieval filtering.

Implementation:

The decision scope query builder constructs
validated resource predicates from trusted grants.

Requested filters are intersected with the
authorized resource predicate.

The repository applies scope constraints to:

- Individual decision retrieval.
- Decision collection retrieval.
- Collection counts and pagination.
- Transactional approval updates.

Collection retrieval and count operations use
the same authorization and filter predicate.

Scope-constrained repository queries use
simple collation to preserve exact matching.

Rationale:

Prevent unauthorized resource disclosure through
individual records, collection results, totals
or pagination metadata.

Limitations:

Collection retrieval and counting are separate
database operations.

A consistent concurrent snapshot across both
operations is not guaranteed.

Repository operations remain internal persistence
contracts, not unrestricted external agent tools.

Evidence:

Controlled MongoDB verification of project and
module boundaries, incompatible filters,
pagination and cross-project isolation.

Status: Implemented and verified.

### D-030 - Transactional Scope Enforcement

Approved direction:

Resource authorization must remain effective
throughout transactional decision approval.

Implementation:

The approval service validates permission and
trusted scope before opening a database session.

Permission and scope are evaluated again inside
the transaction callback.

The decision lookup and conditional approval
update use the authorized resource predicate.

The conditional update requires the expected
decision identifier and proposed status.

Decision approval and governance event creation
remain part of the same transaction.

Repository approval requires an active
transaction session.

Rationale:

Prevent unauthorized updates, stale authorization
assumptions and partial governance persistence.

Verification:

- Authorized transactional approval.
- Unauthorized transactional lookup.
- Repository-level scope denial.
- Simulated transaction retry with scope loss.
- Controlled transactional rollback.
- Concurrent approval regression.
- Post-restart persistence verification.

Limitations:

Scope reevaluation during retry was verified
through controlled simulation.

An actual MongoDB driver-triggered transaction
retry with changing authority was not established.

Immediate revocation and cancellation of already
executing operations remain outside MB-008.

Status: Implemented and verified within the
recorded scenarios.

### D-031 - Scope-Aware Error Semantics

Approved direction:

Authorization failures must preserve predictable
HTTP behavior and avoid unnecessary disclosure
of protected resource existence.

Implementation:

The existing authentication and permission
error contracts remain applicable.

The scope authorization behavior includes:

- 401 OWNER_UNAUTHORIZED for untrusted
  authorization contexts.
- 403 PERMISSION_DENIED for trusted identities
  without the required action permission.
- 403 SCOPE_DENIED when valid scope authority
  cannot be established or a requested creation
  falls outside the authorized resource boundary.
- 404 DECISION_NOT_FOUND for individual
  decision retrieval or approval when the
  resource is absent or outside authorized scope,
  after applicable authorization prerequisites.
- 200 with an empty collection when valid
  requested filters do not intersect authorized
  resources.
- 409 INVALID_DECISION_TRANSITION for invalid
  transitions on accessible decisions.

Existing concurrent state conflict behavior
remains applicable.

Rationale:

Distinguish authentication, permission, scope
and domain failures while limiting disclosure
of inaccessible decision existence.

Limitations:

Equivalent not-found responses do not establish
protection against every possible side channel.

Restricted-scope behavior was verified through
controlled service and repository scenarios,
not through operational restricted HTTP actors.

Status: Implemented and verified within the
declared scope.

### D-032 - Incremental Scope Extensibility

Approved direction:

Scope authorization must support incremental
architectural evolution without implementing
unnecessary future infrastructure.

Implementation:

Scope contracts, trusted assignment resolution,
scope policy evaluation and repository query
construction are separated into explicit
internal responsibilities.

The current implementation supports global,
project and module scope levels only.

Future organization, department, agent and task
authorization dimensions require separately
approved architecture and implementation.

Persistent action approvals remain planned
under MB-009.

Revocation and emergency stop mechanisms
remain planned under MB-010.

Rationale:

Preserve the approved Modular Monolith and
deterministic-first architecture while allowing
controlled extension of authorization policies.

Status: Current scope foundation implemented.
Additional authorization dimensions remain planned.

### MB-008 decision register boundaries

D-024 through D-032 consolidate architectural
direction and implementation choices approved
during CPIS-CHG-005.

D-023 remains an applicable architectural
decision. MB-008 advances its scope authorization
component without completing persistent action
approvals or revocation.

These entries are documentary memory records,
not MongoDB approval records.

They must not be automatically imported into
MongoDB as approved decisions.

No persistent identity or scope management
infrastructure was introduced.

No database schema migration, new dependency
or Gemini integration was introduced.

Stage 06 and Stage 07 verification are complete
within their declared acceptance criteria.

Formal MB-008 closure remains subject to
documentation review and authorized repository
operations.

Supporting evidence:

- [System Architecture](../architecture/01-SYSTEM-ARCHITECTURE.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [API Reference](../architecture/03-API-REFERENCE.md)

The dedicated MB-008 verification document and
operational checkpoint are planned deliverables
of Stage 08.
