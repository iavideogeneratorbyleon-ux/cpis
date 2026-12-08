# CPIS — Transactional Governance Verification

Date: 2026-12-08. Change: CPIS-CHG-002. Packages: MB-004 and MB-005. Branch: `feature/governance-audit-trail`. Base commit: `ec87dc9`. Environment: local development API and MongoDB Atlas `cpis`, project `cpis-test`.

## Scope
Modified `server/src/repositories/projectDecision.repository.ts` and `server/src/services/projectDecision.service.ts`; added `server/src/scripts/verifyGovernanceRollback.ts` and `server/src/scripts/verifyConcurrentApprovals.ts`. No route, controller, model, dependency or public HTTP contract changes identified in the reviewed diff. Internal repository approval now requires a session; read session is optional.

## Evidence
| Scenario | Observed result |
|---|---|
| TX-001–005 | Isolated decision created and read; missing/invalid owner credentials rejected (401); original proposed decision unchanged, no event |
| TX-006–009 | Authorized approval (200), persisted decision and matching audit event verified |
| TX-010–011 | Repeated approval rejected (409); original metadata and single event preserved |
| TX-012–013 | Controlled rollback script: 13/13 reported checks, exit 0 |
| TX-014 | Concurrent approval script: 13/13 reported checks, exit 0; one 200 and one 409 |
| TX-015 | Backend restart and persistence verification: 7/7 reported steps |
| TypeScript | noEmit verification passed |
| Git audit | Four authorized functional files; no whitespace errors reported, including new scripts; no staged changes |

Reported check totals are grouped checks, not counts of individual assert calls. Evidence is owner-provided execution output and Atlas observations, not independently rerun for this report.

| Scenario | Decision ID | Final state | Event ID |
|---|---|---|---|
| Approval | `6b1876ad3fba9ea9515907bb` | approved | `6b187c963fba9ea9515907bc` |
| Rollback | `6b18826aa18af3202d2157fd` | proposed | none |
| Concurrency | `6b1884763fba9ea9515907bd` | approved | `6b1884773fba9ea9515907be` |

Approval timestamps (UTC): normal `2026-12-08T21:54:30.929Z`; concurrent `2026-12-08T22:28:07.504Z`. Event timestamps match. Rollback preserved the entire original decision, including null approval fields, timestamps and version. Restart checks preserved all three decisions and the two events.

## Experience
TX-006 initially returned 401 because the Postman Vault allowed domain did not match the HTTP local endpoint. Correcting the domain to `http://localhost` resolved the test. No code correction was needed. Never record the owner key in documentation.

## Audit observations
| ID | Observation |
|---|---|
| OBS-001 | Mongoose `new: true` deprecation; consider `returnDocument: after` in a separate change |
| OBS-002 | Unnecessary service formatting increased review noise |
| OBS-003 | Initial tracked diff check omitted untracked scripts; subsequent no-index checks reported no errors |
| OBS-004 | Concurrency script uses fixed local URL and port |
| OBS-005 | Rollback script uses fixed project-owner identity |
| OBS-006 | Test records retained; future retention policy needed |
| OBS-007 | Generic catch blocks limit diagnostics |

No blocking defect identified within tested scope. Observations are not authorization for additional changes.

## Limitations and pending security gates
Rollback injects a failure before event insertion, not after insertion or during a real database outage. Concurrency covers two requests in one observed run. HTTP timeout does not guarantee server cancellation. Unknown commit outcomes require reconciliation. No database-level immutability, comprehensive security, load or disaster recovery certification. Credential rotation and least-privilege verification remain MB-006; privileged tests occurred before formal closure of that gate. Read/create authorization and production readiness remain incomplete.

## Resources and disposition
No new dependencies or Gemini calls; direct Gemini cost USD 0. Infrastructure and ChatGPT usage costs not measured. MB-004 and MB-005 technically verified; formal closure pending authorized commit. No historical event backfill.
