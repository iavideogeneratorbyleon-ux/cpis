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
