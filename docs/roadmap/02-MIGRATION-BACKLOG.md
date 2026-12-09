# CPIS — Migration Backlog

Approved 2026-12-08. 36 work packages, not persisted tasks or time estimates. P0 critical; P1 operational MVP; P2 improvement; P3 future. Phase sequence approved; dependencies and gates below are planning guidance, not permission to execute.

| ID | Phase | Priority | Work package |
|---|---|---|---|
| MB-001 | 00 | P0 | Consolidate architecture and audit documentation |
| MB-002 | 00 | P0 | Record approved architectural decisions |
| MB-003 | 00 | P0 | Establish migration checkpoint |
| MB-004 | 01 | P0 | Complete transactional Governance Audit Trail |
| MB-005 | 01 | P0 | Verify atomicity, rollback and regression |
| MB-006 | 01 | P0 | Verify credentials and MongoDB privileges |
| MB-007 | 01 | P0 | Implement identity and granular permissions |
| MB-008 | 01 | P0 | Implement scope authorization and policies |
| MB-009 | 01 | P0 | Implement persistent action approvals |
| MB-010 | 01 | P0 | Implement revocation and stop mechanisms |
| MB-011 | 02 | P0 | Define structured memory contracts |
| MB-012 | 02 | P0 | Implement provenance, scope and versioning |
| MB-013 | 02 | P0 | Implement Knowledge and Experience Memory |
| MB-014 | 02 | P0 | Implement deterministic context retrieval |
| MB-015 | 02 | P0 | Verify persistence and restart recovery |
| MB-016 | 03 | P0 | Implement Agent Manager and Developer Agent L2 |
| MB-017 | 03 | P0 | Implement Goal Manager |
| MB-018 | 03 | P0 | Implement Task Manager and dependencies |
| MB-019 | 03 | P0 | Implement operational checkpoints |
| MB-020 | 03 | P0 | Implement initial deterministic Orchestrator |
| MB-021 | 04 | P1 | Implement local read-only access |
| MB-022 | 04 | P1 | Implement Git inspection and controlled verification |
| MB-023 | 04 | P1 | Implement authorized writes and protected paths |
| MB-024 | 05 | P1 | Implement Usage Tracking and Pricing Registry |
| MB-025 | 05 | P1 | Implement budgets, reservations and limits |
| MB-026 | 05 | P1 | Implement Context Budget and deduplication |
| MB-027 | 05 | P1 | Verify usage with simulated provider |
| MB-028 | 06 | P1 | Implement LLM Provider Interface |
| MB-029 | 06 | P1 | Implement Gemini adapter with authorized budget |
| MB-030 | 06 | P1 | Run controlled tests and cost benchmark |
| MB-031 | 07 | P1 | Execute first real Cempai.ai task |
| MB-032 | 07 | P1 | Verify full execution and continuity cycle |
| MB-033 | 07 | P1 | Validate MVP Definition of Done |
| MB-034 | 08 | P2 | Implement human supervision dashboard |
| MB-035 | 09 | P3 | Implement controlled communication and delegation |
| MB-036 | 09 | P3 | Add specialized agents as needed |

## Dependencies and acceptance gates
- 00: verified baseline, approved architecture/backlog, documentation and authorized checkpoint commit.
- 01: MB-004 before MB-005; verify credentials/privileges before privileged tests; identity before scope/approval/revocation. Unauthorized actions rejected independently of LLM.
- 02: contracts before persistence/retrieval; verify restart and scope/provenance/version handling.
- 03: agent identity and goals before tasks, checkpoints and orchestration; verify authorized task resumption.
- 04: read-only before tests and writes; protect paths, secrets and Git operations; no unrestricted shell.
- 05: pricing/usage before budgets/reservations; simulated provider proves overbudget requests never invoke provider.
- 06: interface and simulated controls before paid Gemini; explicit model, verified prices and separate approved budget; compare equivalent tasks and record actual usage.
- 07: real Cempai task read-only proposal then authorized edits, tests, evidence, cost and checkpoint; verify MVP gates.
- 08–09: optional future, only demonstrated need.

M1 phases 00–03 (20 packages); M2 04–05 (7); M3 06–07 (6); M4 08–09 (3).

## MB-004 first functional change (authorized, implemented and verified)
P0, high impact, L2, deterministic. Candidate changes: projectDecision.repository.ts and projectDecision.service.ts. Reuse governanceEvent repository/model; preserve controller/routes and HTTP contracts. Same session for read/conditional update/event. No backfill. Acceptance: successful approval and event persist together; event failure rolls back approval; unauthorized request changes nothing; repeat approval creates no duplicate event; existing HTTP contracts preserved; TypeScript passes; regression and rollback evidence; no new dependencies or Gemini; documentation/checkpoint reflect actual result. MB-005 verifies write/rollback behavior with separately authorized test data. Unknown commit outcomes must be reconciled, not assumed rollback.

## Progress as of 2026-12-08
- MB-001–003: CLOSED; architecture baseline commit `ec87dc9`.
- MB-004–005: CLOSED; transactional governance implementation and verification consolidated under CPIS-CHG-002, commit `4cc7d47`.
- MB-006: CLOSED; security verification and remediation consolidated under CPIS-CHG-003, commit `abe4a3a`. Historical sequencing deviation: privileged development tests ran before this security gate was formally closed. This deviation must not be treated as security approval.
- MB-007–036: pending. MB-007 is the next work package, subject to scope approval.

Evidence: [transactional governance verification](../testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md) and [Checkpoint 004](../checkpoints/004-2026-12-08.md).

## Feature freeze
MVP: Developer Agent L2, structured memory, deterministic retrieval, governance/audit, goals/tasks, local Git integration, cost controls, bounded Gemini, continuity. Deferred: marketing/finance/social agents, multi-agent collaboration, embeddings, dynamic model routing, advanced dashboard, microservices, commercialization. No paid Gemini in phases 00–05.

## MVP Definition of Done
Independent CPIS; MongoDB restart persistence; persistent Developer identity; structured memory; relevant context; goals/tasks; checkpoints; verifiable governance; reject unauthorized actions; controlled Cempai repo access; budgets/limits; attributed Gemini consumption; deterministic operations; audit trail; evidence of real Cempai task. Quality gates: functional, regression, governance, persistence, security, resources, documentation, recovery.

## Progress update - CPIS-CHG-003

Date: 2026-12-08

### Completed baseline

MB-001 through MB-005 are formally closed.

CPIS-CHG-002 was committed and pushed successfully.

Verified commit:

4cc7d4721c719803d41e96a72831c740c43b197a

### MB-006 - Security verification

Technical remediation is complete.

- SEC-F001: environment file protection resolved.
- SEC-F002: restricted runtime identity implemented.
- SEC-F003: unrestricted network access removed.
- Transactional approval and rollback verified.
- Permanent runtime configuration verified.
- Legacy privileged identity retired.
- On-demand administrative identity strategy approved.

Current status:
CLOSED - Technical verification, documentation review,
authorized commit and remote verification completed.

Evidence:
docs/testing/02-SECURITY-VERIFICATION.md

Checkpoint:
docs/checkpoints/005-2026-12-08.md

### Progress accounting

| Scope | Formally closed | Total | Progress |
|---|---:|---:|---:|
| Phase 01 | 3 | 7 | 42.9% |
| Milestone 01 | 6 | 20 | 30.0% |
| Overall roadmap | 6 | 36 | 16.7% |

### Next work package

MB-007 - Identity & Granular Permissions.

MB-007 must not be treated as authorized for implementation
until MB-006 is formally closed and its scope is approved.

The approved migration strategy does not authorize
additional database administration or schema changes.


### Formal MB-006 closure evidence

- Status: CLOSED.
- Security verification: 7/7.
- Security findings resolved: 3/3.
- Remote verification: 8/8.
- Verified implementation commit: abe4a3ad763312f763b5c771ca065b4f64b2b4cf
- Branch: feature/governance-audit-trail
- Local and remote commit hashes matched.
- Ahead: 0. Behind: 0.
- Working tree was clean at remote verification.
- MB-007 remains pending scope authorization.

## MB-007 implementation and verification update

Date: 2026-12-09.
Change: CPIS-CHG-004.
Phase: 01 - Core & Governance Foundation.
Milestone: 01.

Work package: MB-007 - Identity and granular permissions.

This update supersedes earlier operational status
statements concerning MB-007 without rewriting
historical progress records.

### Current work package status

Technical implementation: Complete.

Technical verification: Passed.

Regression quality gate: Passed.

Documentation and closure: In progress.

Formal work package status: Not yet closed.

### Implementation delivered

- Generalized actor identity contract.
- Human, agent and system actor types.
- Runtime-validated authorization contexts.
- Deterministic role and permission registry.
- Default Deny authorization.
- Authentication for all decision endpoints.
- Independent service-level authorization.
- Trusted proposer and approver attribution.
- Historical decision compatibility.
- Request-scoped authorization context cleanup.

Only the configured human Project Owner currently
has operational authentication.

Contributor and observer roles have been verified
through deterministic permission tests.

Operational agent authentication and persistent
identity management remain future capabilities.

### Implementation boundaries

Authorized implementation files: 13.

Modified implementation files: 8.

New implementation files: 5.

No new dependencies were introduced.

No database privilege expansion was performed.

No new collections or indexes were introduced.

No historical identity backfill was performed.

The existing governance event schema and decision
transition policy were preserved.

### Technical verification

| Verification group | Reported result |
|---|---|
| Deterministic identity and authorization | 69/69 |
| Transactional rollback | 18/18 |
| Concurrent approvals | 17/17 |
| Restart and persistence | 45/45 |
| Final implementation scope | 8/8 |
| Regression quality gate | 157/157 |

The aggregate combines automated assertions and
manual verification criteria.

It does not represent 157 independent test cases.

The HTTP-009B operational credential-selection
incident and authorized recovery remain documented.

### Security findings disposition

ID-F001 through ID-F005 have been addressed
within the authorized implementation and tested
boundaries.

This does not constitute production security
certification.

### Documentation and memory

Architectural decisions D-014 through D-023
record the established identity and authorization
architecture.

Project experiences E-013 through E-027 record
implementation observations, verification results,
operational incidents and reusable lessons.

The documentation register contains:

- 23 project decision records.
- 27 project experience records.
- 50 total documentary memory records.

These are documentation records, not automatically
approved or persisted MongoDB memory records.

### Remaining closure requirements

- Complete the authorized documentation scope.
- Complete the final documentation quality gate.
- Verify the complete repository change scope.
- Obtain authorization for repository operations.
- Complete and verify the authorized commit.
- Complete any separately authorized remote
  repository synchronization.
- Record formal work package closure.

No formal closure is established by this update.

### Current formal roadmap progress

| Scope | Closed packages | Total packages | Progress |
|---|---|---|---|
| Phase 00 | 3 | 3 | 100% |
| Phase 01 | 3 | 7 | 42.9% |
| Milestone 01 | 6 | 20 | 30.0% |
| Global roadmap | 6 | 36 | 16.7% |

MB-007 is technically verified but is not included
in the formal closed-package totals.

### Expected progress after formal MB-007 closure

| Scope | Closed packages | Total packages | Progress |
|---|---|---|---|
| Phase 00 | 3 | 3 | 100% |
| Phase 01 | 4 | 7 | 57.1% |
| Milestone 01 | 7 | 20 | 35.0% |
| Global roadmap | 7 | 36 | 19.4% |

These projected totals must not be interpreted as
completed work before formal closure.

Progress measures work package completion, not
relative engineering effort.

### Remaining Phase 01 work

MB-008 - Scope authorization and policies.

MB-009 - Persistent action approvals.

MB-010 - Revocation and stop mechanisms.

The implemented granular permissions do not
establish project scope authorization.

Project filters are not authorization boundaries.

Request context invalidation does not establish
immediate revocation or cancellation of an
already executing operation.

### Next authorized planning boundary

MB-008 is the next planned work package after
formal MB-007 closure.

Its implementation requires a separate change
scope, impact analysis and Project Owner
authorization.

No MB-008 implementation is authorized by
this roadmap update.

### Resource consumption

Gemini API calls: 0.

Paid LLM calls: 0.

Direct Gemini API cost: USD 0.00.

MongoDB infrastructure and other operational
costs were not independently quantified.

The deterministic-first development strategy
remains unchanged.

### Evidence

- [Identity and Authorization Verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Project Decisions](../memory/01-PROJECT-DECISIONS.md)
- [Project Experiences](../memory/02-PROJECT-EXPERIENCES.md)

---

## Formal closure - CPIS-CHG-004 / MB-007

### MB-007 disposition

- Technical implementation: complete.
- Technical verification: complete.
- Documentation verification: complete.
- Implementation commit: `82b00fe966170ad300d54f75609fde50f961760d`
- Implementation remote synchronization: verified.
- Formal closure authorization: granted by the owner.
- Closure effective after this record is committed,
  synchronized, and verified against the remote branch.

Upon satisfaction of these closure conditions,
MB-007 is CLOSED.

The previous MB-007 implementation update remains
preserved as historical evidence.

### Completion evidence

| Verification | Result |
| --- | --- |
| TypeScript compilation | PASS |
| Deterministic identity checks | 69/69 |
| Transactional rollback | 18/18 |
| Concurrent approvals | 17/17 |
| Restart and persistence | 45/45 |
| Implementation scope | 8/8 |
| Aggregate regression criteria | 157/157 |
| Repository and scope verification | 18/18 |
| Documentation integrity | 25/25 |
| Controlled implementation staging | 14/14 |
| Implementation synchronization | 6/6 |

Repeated deterministic verification does not increase
the historical regression total.

The aggregate regression result combines automated
checks and manually verified acceptance criteria.

### Roadmap progress after effective closure

| Scope | Before closure | After closure |
| --- | --- | --- |
| Phase 00 | 3/3 - 100% | 3/3 - 100% |
| Phase 01 | 3/7 - 42.9% | 4/7 - 57.1% |
| Milestone 01 | 6/20 - 30.0% | 7/20 - 35.0% |
| Global roadmap | 6/36 - 16.7% | 7/36 - 19.4% |

The migration backlog retains its original 36 work
packages. No work package is added or removed.

### Remaining Phase 01 work packages

| Work package | Subject | Status |
| --- | --- | --- |
| MB-008 | Scope Authorization Policies | Pending |
| MB-009 | Persistent Action Approvals | Pending |
| MB-010 | Revocation and Emergency Stop | Pending |

MB-008 is the next planned work package.

Its implementation is not authorized by the closure
of MB-007.

### Resource and scope boundaries

- No additional functional implementation.
- No database schema migration.
- No new dependencies.
- No Gemini API calls.
- Direct Gemini API cost: USD 0.00.
- Infrastructure costs were not independently measured.
- No merge into main.

### Evidence references

- [Identity verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
- [Operational checkpoint](../checkpoints/006-2026-12-09.md)
- [Security and authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
