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
