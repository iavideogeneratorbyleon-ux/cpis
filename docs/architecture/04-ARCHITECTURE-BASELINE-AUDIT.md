# CPIS — Architecture Baseline Audit

Date: 2026-12-08 | Phase 00 | M1 | baseline `ebeaa71` | branch `feature/governance-audit-trail`.

## Scope and evidence
Read-only review of 13 tracked documents, 16 backend TypeScript files, manifests, configuration and Git status supplied by the owner. No independent remote fetch, database privilege inspection, secret-history scan or full production/security certification. Local working tree clean; origin tracking ref matched. Main baseline c63b886 (v0.1.0). Existing client is a Vite React TypeScript scaffold; backend is Express TypeScript, NodeNext, MongoDB/Mongoose. Preserve modular monolith.

## Source and contract findings
- Decision model: project_decisions, 14 explicit fields plus timestamps, _id and __v; indexes project/module/status, project/category, tags. Creation explicitly excludes approval metadata. States proposed, approved, rejected, deprecated. Policy allows proposed→approved/rejected and approved→deprecated; only approval route implemented.
- Repository: conditional atomic approval on proposed status; no session in approval or read. List filters project/module/category/status/impact/tags; stable sort createdAt and _id descending; page default 1 max 10000 at controller, limit default 20 max 100. Deep pagination cost not measured.
- GovernanceEvent: project_governance_events, eight immutable schema fields project, decisionId, action, fromStatus, toStatus, actorId, occurredAt, metadata; only decision_approved action. Repository requires active ClientSession and saves with session. No update/delete repository methods; not a database-level immutability guarantee. Service does not invoke event repository or start transaction. No historical backfill authorized.
- Owner middleware validates 64 lowercase hex key, timingSafeEqual, server-side owner identity; missing/invalid credentials 401, missing/invalid configuration 503. Read/create routes lack explicit auth; local development only. No global auth. Rotation after possible exposure and effective Atlas privileges unconfirmed.
- Server binds 127.0.0.1:3000 by default, CORS localhost:5174 (client port alignment pending), connects to cpis before listen. Health is not a live database probe. Error middleware hides generic internal details. Transaction script reads project_memory_metadata, commits, closes session; no explicit document writes.
- API: GET /api/health; GET/POST /api/decisions; GET /api/decisions/:id; PATCH /api/decisions/:id/approve. Success envelope success/data (list also pagination; health message/service/status). Errors success:false,message,code. Preserve 14 codes: VALIDATION_ERROR, INVALID_CATEGORY, INVALID_IMPACT, INVALID_TAGS, INVALID_ID, INVALID_QUERY, INVALID_PAGINATION, INVALID_JSON, OWNER_UNAUTHORIZED, DECISION_NOT_FOUND, INVALID_DECISION_TRANSITION, DECISION_STATE_CONFLICT, OWNER_AUTH_NOT_CONFIGURED, INTERNAL_ERROR.
- Environment template contains empty secret placeholders; server/.env ignored and untracked in current tree, not a history scan. No secret values recorded. Template and gitignore lack final newline (cosmetic).

## Documentation findings
13/13 inspected: docs README, foundation, three architecture, three governance, two memory, roadmap, two checkpoints. Preserve historical records. Index omitted checkpoint 002. Old architecture/API/database docs predate audit event foundation; align with new baseline without rewriting history. Planned collections and experience persistence not established by docs. Decision approval is not action authorization or implementation verification. Six historical design decisions are not automatic MongoDB approvals. Experiences: unsaved service file resolved compile issue; missing test ID recovery details unconfirmed; 401 resolved after restart, stale environment plausible but not proven. Working change-control policy needs canonical alignment. No production readiness claim.

## Dependencies
Node v26.13.0, npm 11.20.0. Server direct installed: cors 2.8.6, dotenv 18.0.10, express 5.3.0, mongoose 9.13.2, @types/cors 2.8.19, @types/express 5.0.6, @types/node 26.6.11, tsx 4.23.15, typescript 7.0.2. Client: @tailwindcss/vite 4.3.5, @types/node 26.6.11, @types/react-dom 19.3.0, @types/react 19.3.3, @vitejs/plugin-react 6.3.1, oxlint 1.97.0, react-dom 19.3.1, react 19.3.1, tailwindcss 4.3.5, typescript 7.0.2, vite 8.4.1. All direct ranges satisfied. Tailwind plugin configured; CSS/build not verified today. No declared AI SDK or test scripts. No vulnerability/transitive audit. Preserve CJS/NodeNext; main metadata differs from start script, no change required now.

## Baseline verification
| ID | Evidence | Result |
|---|---|---|
| BASE-001 | npm server ls --depth=0 | 9/9 |
| BASE-002 | npm client ls --depth=0 | 11/11 |
| BASE-003 | server tsc --noEmit --incremental false | exit 0 |
| BASE-004 | client app tsc same flags | exit 0 |
| BASE-005 | client node config tsc same flags | exit 0 |
| BASE-006 | git status | clean |
| BASE-007 | GET health | 200 |
| BASE-008 | GET decisions project=cpis-test&page=1&limit=1 | 200, total 1 |
| BASE-009 | GET decisions?page=0 | 400 INVALID_PAGINATION |
| BASE-010 | GET decisions/invalid-id | 400 INVALID_ID |
| BASE-011 | tsx src/scripts/verifyTransactions.ts | exit 0, read transaction committed |
| BASE-012 | PATCH approval without key | 401 OWNER_UNAUTHORIZED |
| BASE-013 | PATCH approval with malformed key | 401 OWNER_UNAUTHORIZED |
| BASE-014 | GET test decision after denials | 200, unchanged |
| BASE-015 | git status and rev-parse | clean, ebeaa71 |

Test decision 6b1759f6dbf8ae15e7940d9e, cpis-test, approved, project-owner, approvedAt and updatedAt 2026-12-08T02:03:38.565Z, __v 0 unchanged. Historical checkpoint 002: tests 12–16, 19/19 assertions, separate evidence. Current regression partial: no valid-key approval/conflict, write atomicity, rollback, full build or restart recovery verified. No explicit document writes requested; automatic server index initialization not independently checked.

## Architecture Gap Analysis — approved
| Component | Status | Next phase |
|---|---|---|
| Orchestrator | MISSING | 03–07 |
| Governance Manager | PARTIAL | 01 |
| Agent Manager | MISSING | 03 |
| Memory Manager | PARTIAL | 02 |
| Goal Manager | MISSING | 03 |
| Task Manager | MISSING | 03 |
| Context Manager | MISSING | 02–06 |
| Resource Manager | MISSING | 05 |
| Audit Manager | PARTIAL | 01 |

Missing means no dedicated implementation identified in inspected backend, not absence of reusable foundations. Three partial, six missing, no identified architectural conflict. Source classification 9 compatible/7 partial. Prior review recorded 33 DOC, 8 initial DEP, 50 SRC and 3 SEC observations; subsequent dependency and contract checks refined them. These are observations, not defect counts. Preserve existing contracts/models/policy/error handling; extend decision repository/service and authorization incrementally. No rewrite. ADR identifier CPIS-ADR-001 proposed; strategy approved in conversation 2026-12-08.

## Pending gates
Verify rotation and privileges, authenticated read/create scope, transaction writes/rollback, restart recovery, full build, dependency security, actual costs. No Gemini calls during audit; direct Gemini cost $0, infrastructure costs unmeasured. First functional change MB-004 selected, not yet authorized for implementation.
