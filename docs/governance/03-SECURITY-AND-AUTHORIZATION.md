# Security and authorization
Local development only. Owner authorization uses a 32-byte random secret encoded as 64 lowercase hex characters. Server configuration: CPIS_OWNER_ID, CPIS_OWNER_API_KEY. Header: x-cpis-owner-key. Owner authentication validates credential format and
compares credentials using timingSafeEqual.

The middleware establishes a trusted authorization
context in res.locals.authorizationContext.

The compatibility field res.locals.ownerId is
derived from the authenticated identity.

The authorization context, rather than a standalone
actor identifier, is required by protected services. Missing/invalid credentials return 401; invalid server configuration returns 503.

The Project Owner may authorize permitted decision
transitions.

All four decision endpoints require authentication.

Protected services independently enforce their
required permissions.

Future AI agents may propose and read only through
explicitly authorized and scoped operations.

Agents must not self-approve critical changes or
assign their own permissions.

No production exposure until authentication,
authorization, transport security, CORS and rate
limits are reviewed.

Keep server/.env untracked; check with git check-ignore and git ls-files. Provide only empty placeholders in .env.example. Use Postman Vault or private local values. Rotate any exposed credential and restart backend after changing environment. The Project Owner confirmed credential rotation
following the earlier exposure concern.

Independent invalidation testing of the previous
credential was not performed. Do not give the future agent access to secrets, unrestricted filesystem, shell or database credentials.

## Security baseline update — CPIS-CHG-003

Date: 2026-12-08
Work package: MB-006

This section supersedes conflicting operational security
statements in earlier sections of this document.

### Environment protection

- The runtime .env file is excluded from Git.
- Local file permissions are restricted to mode 600.
- .env.example remains a tracked configuration template.
- Credentials must not be printed, committed or included
  in agent memory, audit metadata or LLM context.

### Owner authentication

The owner credential remains separate from database
authentication.

The configured owner key was verified to contain 64
lowercase hexadecimal characters.

The Project Owner confirmed credential rotation following
the earlier exposure concern.

Independent invalidation testing of the previous owner
credential was not performed.

Postman Vault is used for authorized owner requests.

### Database authentication

The permanent runtime identity is cpis_runtime.

The identity uses cpis_runtime_role with collection-level
permissions:

- project_decisions: find, insert, update.
- project_governance_events: find, insert.

No broad inherited database roles are authorized.

The previous cpis_user identity was retired following
dependency review, owner authorization and functional
verification.

### Network security

The unrestricted Atlas network access entry 0.0.0.0/0
was removed with explicit owner authorization.

Two specific /32 entries remained active at verification.

Fresh database connections for CPIS and Cempai.ai were
successfully verified after the network restriction.

Cempai.ai application-level regression testing was not
performed.

Network access restrictions do not replace authentication.

Changes to public IP addresses may require an authorized
network access update.

### Administrative separation

The approved strategy is On-Demand Migration Identity.

Administrative database credentials must remain separate
from runtime credentials.

Agents must not receive administrative database access.

Temporary migration identities require explicit human
authorization, minimum necessary privileges, verification
and subsequent retirement.

### Governance audit protection

The runtime identity cannot update or remove governance
events.

Unauthorized update, removal and out-of-scope access
attempts were rejected during security verification.

Administrative privileges were inspected without executing
destructive collection or index operations.

The audit trail is append-only relative to runtime
permissions, not universally immutable.

### Remaining security boundaries

The current implementation remains a local development
system, not a production-certified security architecture.

At the time of CPIS-CHG-003, granular identity
permissions, project scope enforcement, persistent
action approvals and revocation controls remained
planned under MB-007 through MB-010.

The subsequent CPIS-CHG-004 update documents the
implemented identity and permission architecture.

Authentication and granular permissions must not
be interpreted as complete scope authorization
or production security.

The current security verification does not replace future
transport security, rate limiting, deployment hardening,
credential lifecycle and application authorization reviews.

### Evidence

See docs/testing/02-SECURITY-VERIFICATION.md.

## Identity and granular authorization - CPIS-CHG-004

Date: 2026-12-09.
Work package: MB-007.

Technical implementation and regression verification
are complete.

Formal closure remains subject to documentation
review and authorized repository operations.

### Security architecture

Authentication, permission authorization and domain
governance are separate responsibilities.

Authentication establishes a trusted actor identity.

Permission authorization determines whether the
actor may perform a class of operation.

Domain governance determines whether the requested
decision transition is valid.

Project scope authorization and persistent action
approval remain separate future enforcement layers.

### Actor identity contract

Supported actor types:

- human
- agent
- system

Supported identity statuses:

- active
- inactive

The ActorIdentity contract includes:

- actorId
- actorType
- roles
- status

An actor type does not automatically grant authority.

Effective permissions are resolved from the
deterministic permission registry.

Only the configured human Project Owner currently
has an operational authentication mechanism.

Agent and system identities are defined at the
contract level but do not yet have operational
authentication mechanisms.

No persistent identity registry was introduced.

### Owner authentication

Owner authentication uses:

- CPIS_OWNER_ID
- CPIS_OWNER_API_KEY
- x-cpis-owner-key

The configured key must contain exactly 64 lowercase
hexadecimal characters.

The configured owner identifier must be non-empty
after trimming.

Credential comparison uses timingSafeEqual.

Successful authentication establishes an active
human identity with the project_owner role.

Client-supplied actor identifiers, roles and
permissions do not determine the authenticated
identity.

Missing or invalid credentials return:

401 OWNER_UNAUTHORIZED.

Missing or invalid server authentication
configuration returns:

503 OWNER_AUTH_NOT_CONFIGURED.

### Trusted authorization context

AuthorizationContext is an opaque TypeScript
contract backed by runtime identity validation.

Successful owner authentication creates a context
associated with its trusted identity in a private
in-memory WeakMap.

The context, identity object and assigned role
array are frozen.

Runtime trust depends on the registered context
object, not on its visible structure or a
TypeScript type assertion.

The following contexts cannot grant authority:

- Missing contexts.
- Fabricated contexts.
- Copied contexts.
- Invalidated contexts.

A standalone actorId or ownerId string is not
sufficient authorization for protected services.

Contexts are not persistent credentials and must
not be serialized as reusable authentication
tokens.

### HTTP context lifecycle

Each authenticated request receives its own
authorization context.

The owner authorization middleware registers
response finish and close handlers.

When either event occurs, cleanup:

- Invalidates the authorization context.
- Removes authorizationContext from res.locals.
- Removes ownerId from res.locals.
- Removes the registered cleanup listeners.

Independent requests use independent contexts.

Invalidating one context does not invalidate
another request's context.

The response lifecycle was verified using
deterministic middleware tests with simulated
response events.

This does not establish cancellation of an
already executing operation or transaction.

Immediate revocation remains pending under
MB-010.

### Granular permission registry

Implemented permissions:

- decision:read
- decision:create
- decision:approve

Implemented roles:

- project_owner
- decision_contributor
- decision_observer

| Permission | project_owner | decision_contributor | decision_observer |
|---|---|---|---|
| decision:read | Allow | Allow | Allow |
| decision:create | Allow | Allow | Deny |
| decision:approve | Allow | Deny | Deny |

Permissions are explicitly assigned.

No wildcard permission or implicit role
inheritance is implemented.

Contributor and observer roles have been verified
through deterministic permission matrix tests.

These roles do not yet have operational credentials.

### Authorization rules

AUTH-001 - Trusted identity required.

Protected operations require a runtime-validated
authorization context.

AUTH-002 - Unknown identity denied.

Unregistered or invalidated contexts cannot grant
authority.

AUTH-003 - Unknown role denied.

Unknown role assignments cannot grant permissions.

AUTH-004 - Unknown permission denied.

Permissions must be explicitly recognized by the
permission registry.

AUTH-005 - Explicit permission grants.

An active identity must possess a recognized role
that explicitly grants the requested permission.

AUTH-006 - No self-assignment.

Clients cannot assign their own trusted roles or
permissions through decision request payloads.

AUTH-007 - Service-level enforcement.

Protected services independently enforce
authorization before persistence access.

AUTH-008 - Independent domain governance.

Actor permission does not bypass decision state
transition requirements.

### Default Deny

The authorization policy rejects untrusted contexts,
inactive identities, invalid role assignments and
unrecognized permissions.

The can operation returns a boolean authorization
result.

The assertPermission operation returns the trusted
identity when authorization succeeds.

Untrusted contexts produce:

401 OWNER_UNAUTHORIZED.

A trusted identity without the required permission
produces:

403 PERMISSION_DENIED.

The permission policy was verified deterministically.

HTTP 403 behavior using operational contributor or
observer credentials has not been verified because
those authentication mechanisms are not implemented.

### Protected HTTP operations

| Method | Endpoint | Permission |
|---|---|---|
| GET | /api/health | Public |
| GET | /api/decisions | decision:read |
| GET | /api/decisions/:id | decision:read |
| POST | /api/decisions | decision:create |
| PATCH | /api/decisions/:id/approve | decision:approve |

All four decision endpoints require owner
authentication in the current implementation.

The health endpoint remains public.

### Protected service operations

| Service operation | Required permission |
|---|---|
| createDecision | decision:create |
| getDecisionById | decision:read |
| getDecisions | decision:read |
| approveDecision | decision:approve |

Service authorization is independent of HTTP
middleware enforcement.

Direct service consumers must provide a trusted
authorization context.

Missing, fabricated and invalidated contexts were
tested against all four protected service
operations.

The deterministic verification confirmed that
these rejected operations did not access the
instrumented persistence methods or start a
MongoDB session.

Repository functions remain internal persistence
operations.

They must not be exposed directly as unrestricted
agent tools.

### Trusted identity attribution

New decision proposals receive proposedBy from
the authenticated actor identity.

Approval attribution uses the authenticated actor
identity to determine approvedBy.

Governance events use the approving actor identity
as actorId.

The approval timestamp is reused as the governance
event timestamp.

Client-supplied identity fields do not determine
persisted proposer or approver attribution.

Historical decisions without proposedBy remain
compatible.

No historical proposer identity was fabricated.

No historical identity backfill was performed.

Application actor identity is separate from
database runtime authentication.

### Database security preservation

The restricted database runtime identity remains
cpis_runtime.

The runtime role remains cpis_runtime_role.

MB-007 did not expand database privileges.

No new collections, indexes or administrative
database operations were introduced.

The transactional governance audit trail remains
protected by the existing runtime permission
matrix.

Database credentials must remain inaccessible
to future agents and LLM providers.

### Security findings disposition

| Finding | Description | Technical disposition |
|---|---|---|
| ID-F001 | Service-level authorization gap | Addressed within tested service boundaries |
| ID-F002 | Unauthenticated decision reads | Addressed |
| ID-F003 | Unauthenticated decision creation | Addressed |
| ID-F004 | Missing authenticated proposer attribution | Addressed for new application-created decisions |
| ID-F005 | Missing granular permissions | Addressed within the implemented permission model |

These dispositions apply to the authorized
MB-007 implementation and verified scenarios.

They do not establish complete production
security or formal work package closure.

### Verification summary

Deterministic identity verification: 69/69.

Transactional rollback regression: 18/18.

Concurrent approval regression: 17/17.

Restart and persistence verification: 45/45.

Final change scope verification: 8/8.

Regression quality gate: 157/157 reported
automated and manual verification criteria.

The HTTP verification included missing and
invalid credentials, authorized operations,
identity attribution and historical document
compatibility.

An operational credential-selection incident
occurred during HTTP-009B.

The incident and authorized recovery must remain
recorded in the verification evidence and project
experience register.

The successful recovery does not erase the
original incident.

### Remaining security boundaries

The trusted context mechanism is not a sandbox
against arbitrary code executing inside the same
Node.js process.

The current implementation does not establish
a security boundary against compromised runtime
credentials or unrestricted internal code access.

Project filters are not authorization boundaries.

Remaining work:

- MB-008: scope authorization and policies.
- MB-009: persistent action approvals.
- MB-010: revocation and stop mechanisms.

Persistent identity management and operational
agent authentication remain future capabilities.

The implemented owner credential does not
authorize future agents to impersonate the owner.

No agent may receive unrestricted access to
the owner credential, database credentials,
filesystem or shell.

Transport security, rate limiting, deployment
hardening and credential lifecycle management
require further review before production use.

### Evidence

- [Identity and Authorization Verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
- [API Reference](../architecture/03-API-REFERENCE.md)
- [Database Architecture](../architecture/02-DATABASE-ARCHITECTURE.md)
- [Project Decisions](../memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](../memory/02-PROJECT-EXPERIENCES.md)

No paid Gemini execution or additional security
implementation is authorized by this document.

## Scope authorization and security - CPIS-CHG-005

Date: 2026-12-09.
Work package: MB-008.
Phase: 01 - Core & Governance Foundation.
Documentation authorization: DOC-AUTH-001.

Technical implementation: Complete.
Technical verification: Passed.
Formal work package closure: Pending.

This section supersedes earlier statements
identifying project and module scope authorization
as unimplemented.

Historical security records remain preserved.

### Security objectives

MB-008 extends the existing identity and
granular permission foundation with independent
resource scope authorization.

The implementation follows the approved
governance principles:

- Human authority.
- Default deny.
- Least privilege.
- Separation of authorization responsibilities.
- Explicit scope enforcement.
- Defense in depth.
- Fail-closed authorization.
- No self-escalation.
- Traceability and accountability.

Revocability remains an architectural
requirement with additional implementation
planned under MB-010.

The authorization mechanism remains
deterministic and independent of LLM output.

### Independent authorization requirements

A protected decision operation requires:

1. A trusted active authorization context.
2. The required action permission.
3. Valid trusted scope assignments.
4. An authorized resource boundary.
5. Applicable domain and governance validation.

Authentication does not establish unrestricted
resource authorization.

Action permission does not establish scope.

Scope does not grant a missing permission.

A valid scope grant does not bypass domain
validation or decision transition rules.

Client-supplied resource identifiers are
not authorization credentials.

### Approved scope levels

| Scope | Authorized boundary |
|---|---|
| global | Valid resources across projects and modules |
| project | Valid resources within one exact project |
| module | Valid resources within one exact project and module pair |

Module scope is associated with a specific
project.

A module does not represent an organizational
department.

Organization, department, agent and task
scope dimensions are not implemented by MB-008.

### Trusted scope authority

Trusted scope assignments are maintained
separately from actor identity.

The server associates scope assignments
with trusted authorization contexts through
a private WeakMap.

The configured Project Owner receives an
explicit frozen global scope assignment
during successful authentication.

Global scope is not inferred from role
membership or action permissions.

The existing owner credential must not
be delegated to future agents.

Client requests cannot establish or expand
trusted scope assignments.

No public scope assignment endpoint was
introduced.

No persistent scope assignment collection
was introduced.

Invalidating a trusted authorization context
removes its identity and scope associations.

The current mechanism protects trusted
authorization context provenance within
the intended application execution model.

It is not a security sandbox against arbitrary
code executing inside the server process.

### Deterministic scope validation

The scope registry validates supported
grant structures and resource identifiers.

Grant structures must match their supported
scope variant.

Unsupported grant variants, unexpected grant
properties and malformed grant collections
cannot establish valid scope authority.

Empty grant collections are denied.

Sparse or malformed grant collections
are denied.

A malformed grant invalidates the complete
grant collection.

An otherwise valid global grant does not
override an invalid grant in the same collection.

Project and module identifiers must be
non-empty strings with the required
normalization.

Wildcard markers are not accepted.

Matching is exact and case-sensitive.

Multiple valid grants represent a union
of authorized resource boundaries.

Project and module associations must remain
intact.

Independent project and module lists must
not create unintended cross-product access.

Global scope does not bypass resource
identifier validation.

### Decision creation authorization

The protected decision service validates
the required permission and trusted scope.

The requested project and module values
are normalized and validated through the
existing creation contract.

The normalized resource boundary must
be authorized before persistence.

Unauthorized creation must not reach
repository persistence.

The repository create contract remains
unchanged.

Creation authorization is enforced by
the protected service.

Direct internal repository access must
not be exposed as an unrestricted tool
for agents or external callers.

### Individual decision retrieval

Individual retrieval uses a resource-constrained
repository query.

The requested decision identifier is
intersected with the authorized resource
predicate.

An inaccessible decision must not be
returned merely because its identifier
is known.

After applicable authentication, permission,
scope and identifier validation, an inaccessible
decision and an absent decision produce
the same not-found error semantics.

This behavior reduces direct resource
existence disclosure.

It does not establish protection against
every possible timing or other side channel.

### Collection authorization

Collection retrieval applies the authorized
resource predicate before returning records.

Requested filters are intersected with
the authorized resource predicate.

Request filters cannot expand scope.

Valid but incompatible filters return
an empty authorized collection.

Supported repository filters remain:

- project
- module
- category
- status
- impact
- tags

Filter structures are validated before
query construction.

Collection retrieval and count operations
use the same scope and filter predicate.

Pagination metadata is derived from
the constrained count operation.

Scope-constrained queries use simple
collation to preserve exact matching.

Collection retrieval and counting remain
separate database operations.

Concurrent snapshot consistency is not
guaranteed.

### Transactional approval authorization

The approval service validates permission
and trusted scope before opening a
database session.

Permission and trusted scope are evaluated
again inside the transaction callback.

Transactional decision retrieval is
constrained by the authorized resource
predicate.

The conditional approval update requires:

- The expected decision identifier.
- The expected proposed status.
- The authorized resource predicate.
- An active transaction session.

Unauthorized transactional lookup must
not reach decision update or governance
event creation.

A conditional update that does not match
the required state and resource predicate
must not establish successful approval.

Decision approval and governance event
creation remain part of the same transaction.

The existing trusted identity attribution
requirements remain applicable.

Approval does not modify the existing
project or module boundary.

The transaction session is released
through the existing service lifecycle.

Authorization reevaluation during a
transaction callback retry was verified
through controlled simulation.

An actual MongoDB driver-triggered retry
with changing authorization was not
independently demonstrated.

Immediate revocation and cancellation
of executing operations remain outside
the implemented scope.

### Authorization error semantics

| Condition | HTTP status | Error code |
|---|---|---|
| Missing or invalid owner credential | 401 | OWNER_UNAUTHORIZED |
| Untrusted authorization context | 401 | OWNER_UNAUTHORIZED |
| Missing required action permission | 403 | PERMISSION_DENIED |
| Missing or invalid trusted scope authority | 403 | SCOPE_DENIED |
| Creation outside authorized scope | 403 | SCOPE_DENIED |
| Absent or inaccessible individual decision | 404 | DECISION_NOT_FOUND |
| Invalid transition on an accessible decision | 409 | INVALID_DECISION_TRANSITION |
| Conditional decision state conflict | 409 | DECISION_STATE_CONFLICT |
| Invalid owner authentication configuration | 503 | OWNER_AUTH_NOT_CONFIGURED |

These conditions are subject to the
applicable validation order.

Existing request validation errors
remain applicable.

Valid collection filters that do not
intersect authorized resources return
HTTP 200 with an empty collection.

SCOPE_DENIED is the additional scope
authorization error introduced by MB-008.

Existing HTTP endpoint paths and public
decision service signatures remain unchanged.

### Resource boundary integrity

The existing project and module fields
define the application resource boundary.

No resource relocation operation was
introduced.

Approval preserves the resource boundary.

No database schema migration was introduced.

The application-level authorization mechanism
does not establish absolute database
immutability of project and module fields.

Direct privileged database access remains
outside the authorization boundary provided
by protected application services.

### Database security continuity

The existing CPIS runtime database identity
and least-privilege architecture remain
applicable.

MB-008 did not require additional database
privileges or collection permissions.

The current scope policies constrain
application repository operations.

They do not replace database authentication,
database authorization or network controls.

Governance events remain append-only
relative to the authorized ordinary runtime
operation model.

Privileged administrative access and
direct database credentials remain separate
security considerations.

No database credential values are included
in this document.

### Security verification evidence

| Verification group | Reported result |
|---|---|
| Stage 06 - Positive and Negative Verification | 259/259 |
| Stage 07 - Regression and Persistence | 297/297 |
| Combined principal acceptance criteria | 556/556 |

The aggregate includes automated assertions
and manual operational criteria.

It does not represent 556 independent
automated test cases.

Verified scenarios include:

- Trusted and fabricated authorization contexts.
- Invalidated authorization contexts.
- Independent permission and scope evaluation.
- Malformed and empty scope grants.
- Exact project and module matching.
- Cross-project resource isolation.
- Project-and-module pair integrity.
- Scope-constrained collection filters.
- Scope-constrained counts and pagination.
- Equivalent inaccessible and absent resource errors.
- Unauthorized transactional lookup.
- Repository-level approval scope enforcement.
- Authorized transactional approval.
- Simulated transaction retry authorization loss.
- Transactional rollback regression.
- Concurrent approval regression.
- Effective backend restart.
- Selected-record persistence verification.
- Authenticated API recovery.

Supplementary script inspection, preflight
and operational recovery evidence remains
separately classified.

### Verification limitations

Only the configured Project Owner currently
has operational authentication.

Restricted scope grants were exercised
through deterministic tests and controlled
service and repository verification contexts.

Restricted actor HTTP authentication was
not independently demonstrated.

The recorded test dataset did not contain
multiple populated modules within cpis-test.

The transaction retry authorization loss
scenario was simulated.

The rollback failure was deliberately
injected before governance event insertion.

The concurrency regression exercised the
configured Project Owner.

Post-restart persistence verification
covered selected decision and governance
records, not every database document.

Independent database queries did not
establish a single concurrent snapshot.

A graceful database connection shutdown
was not independently demonstrated.

The cause of the unsuccessful normal
development server shutdown remains
undetermined.

These limitations must remain visible
when evaluating the current security
assurance level.

### External consultation boundaries

ChatGPT-assisted GitHub and MongoDB Atlas
consultation supported verification and
documentation activities.

These external connectors are not
implemented CPIS Engine integrations.

Read-only consultation was used within
the declared verification scope.

The effective connector write permissions
were not independently audited.

Connector availability does not authorize
repository or database modifications.

Uncommitted local implementation changes
are not established by remote GitHub
document retrieval.

### Remaining security capabilities

The current implementation does not
establish:

- Persistent identity management.
- Operational agent authentication.
- Operational restricted actor authentication.
- Persistent scope assignment management.
- Organization and department scope enforcement.
- Persistent action approvals.
- Immediate revocation.
- Emergency stop mechanisms.
- Cancellation of already executing operations.
- Complete production security certification.

Transport security, deployment hardening,
rate limiting and credential lifecycle
management require further review before
production use.

MB-009 remains planned for persistent
action approvals.

MB-010 remains planned for revocation
and emergency stop mechanisms.

Neither work package is authorized by
this document.

### Governance and resource boundaries

MB-008 did not introduce:

- New HTTP endpoint paths.
- Database schema migrations.
- New software dependencies.
- Additional database runtime privileges.
- Gemini integration.
- Paid LLM execution.

The deterministic-first governance
architecture remains applicable.

No agent may expand its own permissions
or resource scope.

No new implementation or persistent
verification operation is authorized
by this documentation update.

### Supporting references

Architectural decisions:

D-024 through D-032.

Operational experiences:

E-028 through E-040.

Related documentation:

- [Project Decisions](../memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](../memory/02-PROJECT-EXPERIENCES.md)
- [System Architecture](../architecture/01-SYSTEM-ARCHITECTURE.md)
- [API Reference](../architecture/03-API-REFERENCE.md)
- [Database Architecture](../architecture/02-DATABASE-ARCHITECTURE.md)
- [Migration Backlog](../roadmap/02-MIGRATION-BACKLOG.md)

Formal MB-008 closure remains subject to
documentation review and authorized
repository operations.

## MB-009 verified authorization scope

The Action Approval service enforces operation permissions and exact
resource scope with trusted context. It derives requester identity
server-side. The verified rules deny self-approval, constrain
cancellation to the requester or an authorized Owner, and require the
requester's exact ID and actor type for consumption.

CPIS-FIND-009-001 was resolved by synchronously taking a validated,
isolated payload snapshot before asynchronous work. Retries revalidate
identity and resource state against the same payload. Malformed payload
errors stay behind resource authorization. The service independently
recomputes the persisted and supplied v1 fingerprints.

The verified conditional update permits one successful consumption,
with one audit event in the same transaction. The local live race
measured two contenders and a subsequent denial. A controlled failure
after audit insertion confirmed rollback of both changes.

## MB-009 formal security acceptance

Technical Direction accepted the verified service scope at
`084e3a7ecbb9e24cc9aaefa48a06e7936805e168`. The Owner approved
formal MB-009 closure on 2026-12-13 under MB009-REMOTE-AUTH-017.
MB-009 is CLOSED within that accepted scope.

SEC-02 treatment covers persistent approvals at the service boundary,
trusted identity and resource scope, fingerprint integrity, atomic
state and audit writes, single-use consumption, and database-clock
expiration in the reviewed scenarios. CPIS-FIND-009-001 was resolved
and verified offline. The live functional run confirmed the normal
consumption path, a two-contender race, and controlled rollback.

Residual operational risks remain. Restricted actor cases were partly
exercised offline. Operational restricted actor authentication,
revocation under MB-010, emergency stop, HTTP endpoints, and additional
execution surfaces are outside this acceptance. Failover, load or
scalability, deterministic live retry injection, and production readiness
were not verified. No unrelated security finding was closed.

See the [formal closure record](../README.md#formal-closure-record--mb-009)
and the [historical verification record](../testing/05-ACTION-APPROVAL-VERIFICATION.md).
The historical record preserves its pre-closure disposition and hashes.
