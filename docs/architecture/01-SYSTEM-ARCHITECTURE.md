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
