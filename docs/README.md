# Documentation index
Baseline: 2026-12-07, code commit `d6b8508`. These documents describe the conversation-established design and observed tests, not an independent source-code audit.

- [Foundation](00-CPIS-FOUNDATION.md)
- [System architecture](architecture/01-SYSTEM-ARCHITECTURE.md)
- [Database](architecture/02-DATABASE-ARCHITECTURE.md)
- [API](architecture/03-API-REFERENCE.md)
- [Architecture Baseline Audit](architecture/04-ARCHITECTURE-BASELINE-AUDIT.md)
- [Architectural Vision 2.0](architecture/05-ARCHITECTURAL-VISION-2.0.md)
- [Change control](governance/01-CHANGE-CONTROL-MODE.md)
- [Decision lifecycle](governance/02-DECISION-LIFECYCLE.md)
- [Security](governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Decisions](memory/01-PROJECT-DECISIONS.md)
- [Experiences](memory/02-PROJECT-EXPERIENCES.md)
- [Roadmap](roadmap/01-CPIS-ACTION-PLAN.md)
- [Migration Backlog](roadmap/02-MIGRATION-BACKLOG.md)
- [Checkpoint 001](checkpoints/001-2026-12-07.md)
- [Checkpoint 002](checkpoints/002-2026-12-08.md)
- [Checkpoint 003](checkpoints/003-2026-12-08.md)

- [Transactional Governance Verification](testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md)
- [Checkpoint 004](checkpoints/004-2026-12-08.md)

Current implementation update: CPIS-CHG-002, based on `ec87dc9`, reviewed through owner-provided code diffs, script contents and test evidence. Historical baseline references above remain historical.

## Maintenance
Read the checkpoint, relevant policies and actual code before changing anything. Record decisions and evidence separately. Mark planned features as planned; do not silently reconcile contradictions. Update the relevant document and checkpoint when a milestone changes. Code describes actual behavior; approved decisions describe intended behavior. Escalate conflicts to the owner.

## Operational update - 2026-12-08

### Current architectural baseline

CPIS Architectural Vision 2.0 remains the approved
architectural direction.

Current phase:
01 - Core & Governance Foundation.

Current milestone:
01 - CPIS Foundation.

Current change:
CPIS-CHG-003.

Current work package:
MB-006 - Security Verification.

### Verified repository baseline

Branch:
feature/governance-audit-trail

Previous verified and pushed implementation commit:
4cc7d4721c719803d41e96a72831c740c43b197a

### Operational security state

- Permanent restricted runtime identity: cpis_runtime.
- Custom database role: cpis_runtime_role.
- Legacy broad identity: retired.
- Runtime automatic index and collection management:
  disabled.
- Administrative strategy: On-Demand Migration Identity.
- Environment permissions: 600.
- Unrestricted Atlas network access: removed.
- Gemini integration: not started.

### Updated documentation

- [Database Architecture](architecture/02-DATABASE-ARCHITECTURE.md)
- [Security and Authorization](governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Project Decisions](memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](memory/02-PROJECT-EXPERIENCES.md)
- [Migration Backlog](roadmap/02-MIGRATION-BACKLOG.md)
- [Security Verification](testing/02-SECURITY-VERIFICATION.md)
- [Operational Checkpoint 005](checkpoints/005-2026-12-08.md)

### Continuation rule

Read the latest operational checkpoint before resuming
development.

Verify actual repository and runtime state rather than
assuming the checkpoint still reflects the environment.

MB-006 remains pending formal closure.

The next work package is MB-007, subject to explicit
scope approval.

No paid LLM execution is authorized by this update.

## Operational update - CPIS-CHG-004

Date: 2026-12-09.

This update supersedes earlier operational
status statements without rewriting historical
documentation records.

### Current project state

Current phase:

Phase 01 - Core & Governance Foundation.

Current milestone: 01.

Current change: CPIS-CHG-004.

Current work package:

MB-007 - Identity and granular permissions.

Technical implementation: Complete.

Technical verification: Passed.

Documentation and closure: In progress.

Formal work package closure: Pending.

MB-006 remains formally closed.

MB-007 must not be considered formally closed
until the required repository operations and
closure verification have been completed.

### Repository continuity

Active implementation branch:

feature/governance-audit-trail

Pre-change baseline commit:

e40bbeb75a411be414a8dee5cc5aa5e16339ece7

The MB-007 implementation and documentation
changes remain uncommitted at the time of
this update.

Inspect the actual repository state before
resuming operations.

No future commit identifier or remote
synchronization result is assumed.

### Implemented capabilities

MB-007 established:

- Generalized actor identity contracts.
- Human, agent and system actor types.
- Runtime-validated authorization contexts.
- Deterministic role and permission assignments.
- Default Deny authorization.
- Authentication for all decision endpoints.
- Independent service-level authorization.
- Trusted proposer and approver attribution.
- Historical decision compatibility.
- Request-scoped authorization context cleanup.

The existing transactional governance
foundation remains operational within
the verified scenarios.

The restricted MongoDB runtime identity
and permission matrix remain unchanged.

Only the configured human Project Owner
currently has operational authentication.

Contributor and observer permissions were
verified using deterministic tests.

Operational agent authentication remains
a future capability.

### Current documentation navigation

#### Foundation and architecture

- [Architectural Vision 2.0](architecture/05-ARCHITECTURAL-VISION-2.0.md)
- [System Architecture](architecture/01-SYSTEM-ARCHITECTURE.md)
- [Database Architecture](architecture/02-DATABASE-ARCHITECTURE.md)
- [API Reference](architecture/03-API-REFERENCE.md)

#### Governance

- [Change Control Mode](governance/01-CHANGE-CONTROL-MODE.md)
- [Security and Authorization](governance/03-SECURITY-AND-AUTHORIZATION.md)

#### Documentary memory

- [Project Decisions](memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](memory/02-PROJECT-EXPERIENCES.md)

#### Verification

- [Identity and Authorization Verification](testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)

#### Roadmap and operational continuity

- [Migration Backlog](roadmap/02-MIGRATION-BACKLOG.md)
- [Operational Checkpoint 006](checkpoints/006-2026-12-09.md)

This navigation supplements the existing
documentation index.

Earlier documentation references remain
part of the project history.

### Verification summary

| Verification group | Reported result |
|---|---|
| Deterministic identity and authorization | 69/69 |
| Transactional rollback | 18/18 |
| Concurrent approvals | 17/17 |
| Restart and persistence | 45/45 |
| Final implementation scope | 8/8 |
| Regression quality gate | 157/157 |

The aggregate combines automated assertions
and manual verification criteria.

It does not represent 157 independent test
cases.

The HTTP-009B operational incident and
authorized recovery remain documented.

The verification results do not establish
production security certification.

### Documentary memory status

Project decisions:

D-001 through D-023.

Total: 23.

Project experiences:

E-001 through E-027.

Total: 27.

Total documentary memory records: 50.

These records remain repository documentation.

They must not be automatically imported
into MongoDB as approved decisions or
verified persistent memory.

### Current formal roadmap progress

| Scope | Closed packages | Total packages | Progress |
|---|---|---|---|
| Phase 00 | 3 | 3 | 100% |
| Phase 01 | 3 | 7 | 42.9% |
| Milestone 01 | 6 | 20 | 30.0% |
| Global roadmap | 6 | 36 | 16.7% |

MB-007 remains excluded from the formal
closed-package totals.

Progress measures work package completion,
not relative engineering effort.

### Remaining security boundaries

The current implementation does not yet
provide:

- Project scope authorization.
- Persistent action approvals.
- Immediate revocation.
- Emergency stop mechanisms.
- Persistent identity management.
- Operational agent authentication.

Project filters are not authorization
boundaries.

Authorization context invalidation does
not guarantee cancellation of an already
executing operation.

Production deployment requires additional
security review.

### Operational resumption

The latest operational checkpoint is:

checkpoints/006-2026-12-09.md

Before continuing:

1. Read the latest operational checkpoint.
2. Inspect the actual repository state.
3. Verify the active change scope.
4. Identify the last verified operation.
5. Confirm the next authorized action.
6. Reconcile any unexpected differences.

The checkpoint records a pre-closure state.

Its historical status must be reconciled
with subsequent verified operations.

Do not repeat database-writing tests solely
because a development session was restarted.

### Immediate continuation

Complete DOC-005C verification.

Then complete DOC-006:

Final documentation and repository
quality gate.

The combined authorized change scope is:

- 13 implementation files.
- 10 documentation files.
- 23 total changed files.

Exact paths, content and repository state
must be verified.

Commit and remote synchronization require
explicit Project Owner authorization.

### Next planned work package

MB-008 - Scope authorization and policies.

MB-008 implementation remains unauthorized.

Its architecture, contracts, impact analysis
and implementation scope require a separate
change-control process.

### Resource consumption

Gemini API calls: 0.

Paid LLM calls: 0.

Direct Gemini API cost: USD 0.00.

MongoDB infrastructure and other operational
costs were not independently quantified.

The deterministic-first development strategy
remains unchanged.

No additional implementation, database
operation or paid execution is authorized
by this documentation update.

---

## Formal closure - CPIS-CHG-004 / MB-007

### Operational status

- Change ID: CPIS-CHG-004
- Work package: MB-007
- Work package name: Identity and Granular Permissions
- Implementation status: complete and verified
- Owner authorization for formal closure: granted
- Implementation commit: `82b00fe966170ad300d54f75609fde50f961760d`
- Previous baseline: `e40bbeb75a411be414a8dee5cc5aa5e16339ece7`
- Branch: `feature/governance-audit-trail`
- Implementation synchronization: verified
- Formal closure: effective upon successful commit,
  remote synchronization, and final verification of
  this closure record.

This section supersedes earlier operational status
statements concerning MB-007 once the closure
conditions have been satisfied.

### Verified capabilities

- Runtime-validated authorization contexts.
- Deterministic roles and granular permissions.
- Default-deny authorization.
- Authentication for all decision operations.
- Independent service-level authorization.
- Trusted proposer and approver attribution.
- Request-scoped authorization context cleanup.
- Historical decision compatibility.
- Preserved transactional governance.

### Verification summary

- Deterministic identity verification: 69/69.
- Regression quality gate: 157/157.
- Repository and scope verification: 18/18.
- Documentation integrity: 25/25 accumulated criteria.
- Implementation synchronization verification: 6/6.
- Implementation files consolidated: 13.
- Documentation files consolidated: 10.
- Documented project decisions: 23.
- Documented project experiences: 27.

### Roadmap after effective closure

| Scope | Completed | Total | Progress |
| --- | ---: | ---: | ---: |
| Phase 00 | 3 | 3 | 100% |
| Phase 01 | 4 | 7 | 57.1% |
| Milestone 01 | 7 | 20 | 35.0% |
| Global roadmap | 7 | 36 | 19.4% |

### Operational continuity

The next planned work package is MB-008:
Scope Authorization Policies.

MB-008 requires a separate change-control scope and
owner authorization before implementation.

Existing security limitations and maintenance
observations remain applicable.

No Gemini integration or paid LLM execution was
introduced by MB-007.

Direct Gemini API cost: USD 0.00.

### Supporting documentation

- [Migration backlog](roadmap/02-MIGRATION-BACKLOG.md)
- [Operational checkpoint](checkpoints/006-2026-12-09.md)
- [Identity verification](testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
- [Security and authorization](governance/03-SECURITY-AND-AUTHORIZATION.md)
