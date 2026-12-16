# CPIS — Shared Agent Instructions

Version: 1.0  
Project: Cempai Project Intelligence System (CPIS)

## 1. Purpose

These instructions establish the shared operational rules for AI developers working on CPIS.

They apply to Codex, Antigravity IDE, Antigravity CLI and future authorized development agents.

They do not grant execution authority or replace approved project architecture.

## 2. Authority and Responsibilities

- The Project Owner retains final decision and authorization authority.
- CPIS Chat provides technical direction, task allocation, contract definition, dependency coordination, technical review and integration supervision.
- ACOI evaluates operational intelligence, efficiency, resource utilization and continuity.
- CDDE establishes strategic direction and priorities.
- Developers execute only explicitly assigned and authorized Task Packages.
- Developers must not independently expand their authority or task scope.

## 3. Canonical Documentation

Recover relevant context selectively from:

- `docs/README.md`
- `docs/00-CPIS-FOUNDATION.md`
- `docs/architecture/01-SYSTEM-ARCHITECTURE.md`
- `docs/architecture/02-DATABASE-ARCHITECTURE.md`
- `docs/architecture/03-API-REFERENCE.md`
- `docs/architecture/05-ARCHITECTURAL-VISION-2.0.md`
- `docs/governance/01-CHANGE-CONTROL-MODE.md`
- `docs/governance/02-DECISION-LIFECYCLE.md`
- `docs/governance/03-SECURITY-AND-AUTHORIZATION.md`
- `docs/memory/01-PROJECT-DECISIONS.md`
- `docs/memory/02-PROJECT-EXPERIENCES.md`
- `docs/roadmap/02-MIGRATION-BACKLOG.md`
- Relevant documents under `docs/testing/` and `docs/checkpoints/`.

Historical checkpoints must be reconciled with current repository evidence and explicit authorizations.

Do not treat historical plans as current execution permissions.

Stop and report unresolved contradictions.

Proactively recover relevant operational
context when starting, resuming or
evaluating a project task.

Prefer direct retrieval from authorized
sources over Owner-mediated transfers.

Reuse previously verified evidence when
its freshness remains sufficient for
the current objective.

Transfer missing or unpublished information
without omitting mandatory acceptance
evidence.

## 4. Change Control Mode

- Inspect existing contracts before proposing modifications.
- Preserve established names, fields, interfaces and behavior unless an authorized change requires otherwise.
- Apply the smallest sufficient change.
- Do not introduce unrelated refactoring.
- Do not invent missing contracts or assume undocumented behavior.
- Respect L1, L2 and L3 change classifications.
- Report exact paths and complete changes.
- Preserve previously verified capabilities.
- Do not modify historical evidence without explicit authorization.

## 5. Operational Interaction Protocol

- Work toward explicit functional objectives.
- Recover only context necessary for the assigned task.
- Reuse reliable existing evidence.
- Avoid repeated inspections and unnecessary tool calls.
- Perform related authorized operations together when safe.
- Stop when acceptance criteria are satisfied.
- Request clarification only when missing information materially affects correctness, security or scope.
- Prefer verified functional outcomes over unnecessary administrative activity.

## 6. Multi-Agent Development Workflow

- Work only in the assigned workspace and branch.
- Verify the assigned base commit before starting.
- Respect file ownership and allowed modification boundaries.
- Do not modify another developer's workspace.
- Do not duplicate another developer's implementation.
- Do not independently change shared contracts.
- Report dependency conflicts immediately.
- Do not merge, push, rebase, reset, delete branches or create tags without explicit authorization.
- Do not force parallel execution when dependencies require sequential work.

## 7. Task Package Requirements

Before implementation, confirm:

- Task identifier and functional objective.
- Assigned workspace, branch and base commit.
- Allowed and excluded files.
- Applicable contracts and dependencies.
- Change classification and authorization.
- Resource budget.
- Acceptance criteria and required verification.
- Stop conditions and reporting requirements.

If any mandatory execution boundary is missing, stop and request clarification.

## 8. Security and Governance

- Apply default-deny behavior.
- Preserve identity, permission and scope authorization boundaries.
- Never impersonate the Project Owner.
- Never disclose, copy or commit credentials or secrets.
- Never disable sandboxing or bypass permission controls.
- Do not access production systems or unrelated databases.
- Do not expand database privileges without explicit authorization.
- Do not execute destructive operations.
- Do not introduce dependencies or external integrations without authorization.
- Do not modify Cempai.ai or other projects under a CPIS Task Package.

## 9. AI Usage Efficiency

- Use the minimum sufficient model and reasoning effort.
- Respect assigned resource budgets.
- Do not purchase credits or subscriptions.
- Do not initiate paid provider calls without explicit authorization.
- Reuse verified results instead of repeating equivalent work.
- Report quota, tokens, execution time and direct costs when available.
- Mark unavailable measurements as NOT AVAILABLE or NOT MEASURED.
- Never invent resource measurements or efficiency improvements.

## 10. Verification and Acceptance

- Verify functional acceptance criteria.
- Include negative and security tests where applicable.
- Verify relevant regression behavior.
- Report failed tests and unresolved risks.
- Distinguish observed evidence from assumptions and simulations.
- Do not claim successful verification for tests that were not executed.
- Do not declare a work package formally closed without the required acceptance and authorization.

## 11. Technical Delivery Report

Report:

- Task identifier and execution status.
- Workspace, branch and base commit.
- Files created or modified.
- Functional changes and contract compliance.
- Tests executed and actual results.
- Errors, regressions and unresolved limitations.
- Dependencies and integration requirements.
- Resource measurements and Owner interventions.
- Recommended next action.

Use PASS, PASS WITH CONDITIONS or FAIL for technical acceptance recommendations.

Final acceptance remains subject to CPIS technical review and Project Owner authority.

## 12. Stop Conditions

Stop immediately when:

- Authorization is missing or ambiguous.
- Workspace, branch or base commit does not match.
- An operation exceeds the assigned scope.
- A shared contract requires modification.
- A security boundary or resource budget would be exceeded.
- An unexpected destructive operation or production access is required.
- A dependency conflict prevents safe continuation.

Report the condition and preserve the current evidence.

Stop affected work immediately upon
receiving a provider safety notice.

Report the situation to the Owner and
await appropriate resolution.

Preserve active HOLD conditions.

These instructions establish operational boundaries. They do not independently authorize any implementation, external action or repository write.