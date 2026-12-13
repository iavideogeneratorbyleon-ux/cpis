# System architecture

## Current baseline

CPIS follows the approved Modular Monolith architecture
defined in CPIS Architectural Vision 2.0.

Client: React, TypeScript, Vite; Tailwind integration
intended, verify actual configuration.

Server: Node.js, Express, TypeScript, Mongoose, dotenv,
cors.

Database: MongoDB Atlas, dedicated database cpis.

The current implementation remains focused on the
deterministic Core & Governance Foundation.

## Current request architecture

```text
Postman / future dashboard
  -> Express routes
  -> Owner authentication middleware
  -> Trusted authorization context
  -> Controller
  -> Service-level authorization policy
  -> Domain governance policy, when applicable
  -> Repository
  -> Mongoose
  -> MongoDB
```

All four decision endpoints require authentication.

The health endpoint remains public.

Authentication establishes a trusted identity.
Authorization determines whether that identity may
perform the requested operation.

Domain governance policies independently determine
whether the requested state transition is valid.

Authentication does not imply unrestricted authority.

## Source organization

Source folders include:

- config
- controllers
- governance
- middleware
- models
- repositories
- routes
- scripts
- services
- types
- utils

Relative imports use .js specifiers under NodeNext.

Build with npm run build.

## Implemented transactional governance

Change: CPIS-CHG-002.
Work packages: MB-004 and MB-005.

Decision approval uses a Mongoose session and
withTransaction().

The service reads the decision, validates the
transition, conditionally updates the proposed
decision and creates a decision_approved event
using the same session.

The session is ended in finally.

The repository requires an active transaction
for approval.

At the time of CPIS-CHG-002, existing HTTP routes,
controllers, models and dependencies were preserved.

The approval timestamp is reused for the governance
event timestamp.

Controlled rollback, concurrent approval,
authorization rejection, repeated approval and
restart persistence were verified.

Unknown commit outcomes require reconciliation.

See:

[Transactional Governance Verification](../testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md)

## Database security foundation

Change: CPIS-CHG-003.
Work package: MB-006.

Application database access uses the restricted
cpis_runtime identity and cpis_runtime_role.

Runtime and administrative database responsibilities
are separated.

Automatic Mongoose index and collection management
are disabled.

Administrative operations require separate human
authorization.

See:

[Database Architecture](02-DATABASE-ARCHITECTURE.md)

[Security Verification](../testing/02-SECURITY-VERIFICATION.md)

## Identity and granular authorization

Change: CPIS-CHG-004.
Work package: MB-007.

### Identity contract

The generalized identity contract supports:

- human
- agent
- system

An actor identity includes:

- actorId
- actorType
- roles
- status

Only the configured human Project Owner currently
has an operational authentication mechanism.

Agent and system identity types are architectural
foundations, not operational authentication systems.

### Trusted authorization context

Owner authentication issues an opaque authorization
context after validating the configured credential.

The trusted identity is associated with the context
through a private in-memory WeakMap.

The context, resolved identity and assigned roles
are frozen.

Fabricated, copied, missing and invalidated contexts
are rejected.

HTTP authorization contexts are invalidated when
the response finishes or closes.

Context invalidation does not constitute immediate
revocation of an already executing operation.

### Permission registry

The deterministic permission registry defines
explicit role-to-permission assignments.

Implemented roles:

- project_owner
- decision_contributor
- decision_observer

Implemented permissions:

- decision:read
- decision:create
- decision:approve

The authorization policy follows Default Deny.

Unknown roles, unknown permissions, inactive
identities and untrusted contexts cannot grant
authority.

Contributor and observer permissions are verified
through deterministic tests.

These roles do not yet have operational credentials.

### Service-level authorization

Protected decision services independently validate
the trusted authorization context and required
permission before accessing persistence.

The protected service operations are:

- createDecision
- getDecisionById
- getDecisions
- approveDecision

The controller is not the sole authorization boundary.

Approval continues to enforce the independent
decision transition policy and transactional
governance requirements.

### Trusted attribution

New decision proposals receive proposedBy from
the authenticated actor identity.

Approval attribution is derived from the trusted
identity rather than client-supplied identity fields.

Governance event actorId corresponds to the
authenticated approving actor.

Historical decisions without proposedBy remain
compatible.

No historical identity backfill was performed.

### Verified behavior

CPIS-CHG-004 verified:

- Owner authentication.
- Trusted context integrity.
- Explicit role and permission assignments.
- Default Deny behavior.
- Direct service authorization.
- Persistence access prevention for untrusted contexts.
- HTTP context lifecycle.
- Trusted proposer and approver attribution.
- Historical decision compatibility.
- Transactional rollback.
- Concurrent approvals.
- Restart persistence.

Deterministic identity verification: 69/69.

Transactional rollback regression: 18/18.

Concurrent approval regression: 17/17.

Restart and persistence verification: 45/45.

Final change scope verification: 8/8.

The regression quality gate completed 157/157
reported checks, including automated and manual
verification criteria.

Formal work package closure remains subject to
documentation review and authorized repository
operations.

## Current architectural limitations

The implemented identity architecture is not a
persistent identity management system.

The trusted context mechanism is not a security
sandbox against arbitrary code executing inside
the same Node.js process.

Project scope authorization remains pending
under MB-008.

Persistent action approvals remain pending
under MB-009.

Revocation and emergency stop mechanisms remain
pending under MB-010.

The current implementation is not a general-purpose
governance engine or production security
certification.

## Future boundaries

Local repository bridge:

- Read-only initially.
- Explicit root allowlist.
- Exclude secrets and generated files.
- No arbitrary shell execution.

AI adapter:

- Bounded tools.
- Sanitized context.
- No owner credentials.
- No direct database writes.

Verification and cost controls precede paid
autonomous calls.

The dashboard is not yet a verified functional
management interface.

No paid Gemini integration is authorized by
this document.

## Architecture references

- [Architectural Vision 2.0](05-ARCHITECTURAL-VISION-2.0.md)
- [Database Architecture](02-DATABASE-ARCHITECTURE.md)
- [API Reference](03-API-REFERENCE.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Migration Backlog](../roadmap/02-MIGRATION-BACKLOG.md)

## Scope authorization architecture - CPIS-CHG-005

Date: 2026-12-09.
Work package: MB-008.
Phase: 01 - Core & Governance Foundation.
Documentation authorization: DOC-AUTH-001.

Technical implementation: Complete.
Technical verification: Passed.
Formal work package closure: Pending.

This update supersedes earlier statements
identifying scope authorization as unimplemented.

Historical architecture records remain preserved.

### Architectural continuity

MB-008 extends the deterministic governance
foundation introduced by previous work packages.

The approved Modular Monolith architecture
remains unchanged.

The implementation preserves independent
authorization responsibilities:

- Authentication.
- Granular action permissions.
- Resource scope authorization.
- Domain governance.
- Transactional persistence and audit.

Persistent action approvals and immediate
revocation remain planned capabilities.

The current architecture does not depend
on an LLM for authorization decisions.

### Resource scope model

The existing project and module fields
define decision resource boundaries.

The supported scope levels are:

| Level | Authorized boundary |
|---|---|
| global | Valid resources across projects and modules |
| project | Valid resources within one exact project |
| module | Valid resources within one exact project and module pair |

Module scope is project-specific.

A module is not an organizational department.

No organization or department registry
was introduced by MB-008.

Global scope is explicit and does not
bypass resource identifier validation.

### Scope contracts

Implemented internal contracts:

- ScopeLevel.
- ScopeGrant.
- ScopeGrants.
- ResourceScope.

ScopeGrant is a discriminated union.

| Grant level | Required fields |
|---|---|
| global | level |
| project | level, project |
| module | level, project, module |

Grant fields are readonly.

The level field identifies the grant variant.

Project and module fields are strings.

ScopeGrants represents a readonly collection
of ScopeGrant values.

ResourceScope identifies a resource through
its project and module fields.

The authoritative implementation remains
server/src/types/scope.types.ts.

Multiple grants represent a union of
authorized resource boundaries.

Project and module pairs must remain
associated during authorization evaluation.

### Trusted scope assignment

Trusted scope assignments are maintained
separately from ActorIdentity.

The identity context implementation uses
a private WeakMap to associate scope grants
with trusted authorization contexts.

The configured Project Owner receives an
explicit frozen global scope assignment
during successful authentication.

Scope is not inferred from role membership.

Client-supplied project and module fields
identify requested resources.

They do not establish authorization grants.

Invalidating a context removes its trusted
identity and scope associations.

Persistent scope assignment management
remains unimplemented.

Only the configured Project Owner currently
has operational authentication.

### Authorization components

| Component | Responsibility |
|---|---|
| identityContext.ts | Trusted identity and scope association |
| scopeRegistry.ts | Deterministic grant and resource validation |
| scopeAuthorization.policy.ts | Trusted scope resolution and evaluation |
| projectDecisionScope.query.ts | Validated scope and filter query construction |
| projectDecision.service.ts | Permission, scope and domain enforcement |
| projectDecision.repository.ts | Resource-constrained persistence operations |
| scope.types.ts | Internal scope contracts |
| verifyScopeAuthorization.ts | Deterministic scope verification |

These responsibilities remain internal
to the existing server application.

No new external authorization service,
microservice or framework was introduced.

### Logical authorization flow

For protected decision operations:

1. Authenticate the request.
2. Establish a trusted authorization context.
3. Validate the required action permission.
4. Resolve trusted scope assignments.
5. Validate the requested resource or filters.
6. Enforce applicable resource boundaries.
7. Execute the authorized domain operation.
8. Return the authorized result.

The exact sequence of domain validation
depends on the operation.

Individual retrieval and approval enforce
resource scope through constrained lookup.

Collection retrieval intersects requested
filters with authorized resource predicates.

Creation validates the normalized project
and module boundary before persistence.

The service remains an independent
authorization boundary outside HTTP.

Permission and scope policies are invoked
by the protected service.

They are not separate new HTTP middlewares.

### Repository authorization boundary

Scope-constrained repository operations:

- findById.
- findAll.
- approve.

The repository create contract remains
unchanged.

Creation authorization is enforced by
the protected service before persistence.

The scope query builder validates grants
and constructs resource predicates.

Collection retrieval and count operations
use the same scope and filter predicate.

Scope-constrained queries use simple
collation for exact matching.

Global grants still require valid project
and module resource identifiers.

Repository operations are internal
persistence contracts.

They are not unrestricted agent tools.

Collection retrieval and counting are
separate database operations.

Concurrent snapshot consistency is not
guaranteed by the current implementation.

### Transactional approval

The approval service validates permission
and scope before opening a database session.

Permission and scope are evaluated again
inside the transaction callback.

The transactional decision lookup is
constrained by authorized resource scope.

The conditional approval update requires:

- The expected decision identifier.
- The expected proposed status.
- The authorized resource predicate.
- An active transaction session.

Decision approval and governance event
creation remain within the same transaction.

Approval does not change the resource's
project or module fields.

Transaction session cleanup remains
part of the service lifecycle.

The existing transactional governance
foundation is preserved.

### Implementation scope

Modified implementation files:

- server/src/governance/identityContext.ts
- server/src/repositories/projectDecision.repository.ts
- server/src/services/projectDecision.service.ts

New implementation files:

- server/src/governance/scopeAuthorization.policy.ts
- server/src/governance/scopeRegistry.ts
- server/src/repositories/projectDecisionScope.query.ts
- server/src/scripts/verifyScopeAuthorization.ts
- server/src/types/scope.types.ts

Total implementation files: 8.

No database schema migration was introduced.

No new dependencies were introduced.

No HTTP endpoint paths were changed.

Public decision service signatures remain
unchanged.

Internal repository contracts were extended
to require explicit scope grants for
protected retrieval and approval operations.

### Verification summary

| Verification group | Reported result |
|---|---|
| Stage 06 - Positive and Negative Verification | 259/259 |
| Stage 07 - Regression and Persistence | 297/297 |
| Combined principal acceptance criteria | 556/556 |

The aggregate includes automated assertions
and manual operational acceptance criteria.

It does not represent 556 independent
automated test cases.

Verification included deterministic tests,
controlled service and repository scenarios,
real MongoDB transactions, authenticated HTTP
requests and selected-record persistence checks
after an effective backend restart.

Supplementary inspection and operational
recovery evidence remains separately classified.

### Current architectural limitations

The current implementation does not establish:

- Persistent identity management.
- Operational restricted actor authentication.
- Operational agent authentication.
- Persistent scope assignment management.
- Organization or department scope enforcement.
- Persistent action approvals.
- Immediate revocation.
- Emergency stop mechanisms.
- Cancellation of already executing operations.
- Complete production security certification.

Restricted scope verification used controlled
test contexts and explicit repository grants.

Operational restricted actor HTTP verification
remains unavailable.

Transaction retry authorization reevaluation
was verified through controlled simulation.

An actual driver-triggered retry with changing
authority was not demonstrated.

The authorization mechanism is not a sandbox
against arbitrary code inside the server process.

Application-level resource constraints do not
establish absolute database immutability.

### Future governance development

MB-009 remains the next planned work package:

Persistent Action Approvals.

MB-010 remains planned:

Revocation and Emergency Stop.

Neither work package is authorized by this
architecture update.

The deterministic-first development strategy
remains unchanged.

No Gemini integration or paid LLM execution
was introduced by MB-008.

### Supporting architectural decisions

D-024 through D-032 document the approved
scope authorization direction and related
implementation choices.

E-028 through E-040 document the associated
verification and operational experiences.

References:

- [Project Decisions](../memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](../memory/02-PROJECT-EXPERIENCES.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [API Reference](03-API-REFERENCE.md)
- [Architectural Vision 2.0](05-ARCHITECTURAL-VISION-2.0.md)
- [Migration Backlog](../roadmap/02-MIGRATION-BACKLOG.md)

Formal MB-008 closure remains subject to
documentation review and authorized
repository operations.

## MB-009 Action Approval service

`server/src/services/actionApproval.service.ts` exposes request,
getById, approve, reject, cancel, and consume as service operations.
The service uses trusted identity, operation permissions, and resource
scope. Reads do not mutate records. Request fixes expiry and fingerprint
before transaction retries.

Consume captures validated input synchronously before the first await.
Each transaction attempt uses that private snapshot, reloads the
approval, and rechecks authorization. Stored and candidate fingerprints
are calculated independently. Deferred payload errors preserve scoped
lookup and resource authorization precedence.

Lifecycle updates and audit inserts share a transaction. Conditional
state matching enforces single use. The database clock decides expiration
eligibility, and a recorded expiration commits with its event before
the service surfaces the conflict.

The reviewed scope ends at the service boundary. HTTP endpoints,
underlying action execution, operational restricted actor authentication,
revocation, and emergency stop remain outside the verified implementation.
See [MB-009 verification](../testing/05-ACTION-APPROVAL-VERIFICATION.md).
