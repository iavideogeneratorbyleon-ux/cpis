# MB010-B — Persistent identity revocation verification

## Disposition

CPIS independently accepted the persistent execution evidence through PV-19 and confirmed 24/24 tests in the final offline evaluator suite. The verified candidate is on `feature/mb010-persistent-identity-revocation`, based on `ed7280185b17edebac6a08d8f9fb81af3a5c08df`. Formal integration and closure require separate approval. General HOLD remains active. MB-010 and SEC-03 remain open.

## Verified behavior

The persistent identity state is keyed by actor type and ID and has a unique index. Production Owner authentication checks the active database state and binds the trusted context to its generation. Protected Project Decision and Action Approval operations revalidate that identity and apply the existing permission and resource-scope checks. Protected writes fence the identity inside the business transaction. A retry revalidates the original context and generation.

Ordinary revocation requires the designated permission and global scope. Revocation and exceptional recovery change the persistent status, increment the generation and fence, and append the security audit event in the same transaction. Recovery leaves earlier contexts invalid. Exceptional initialization denies reuse of an identity with retained history, including when its state document is absent. The recovery audit identifies `system:local-recovery-cli` as the authenticated exceptional mechanism. Ordinary audit attribution comes from the trusted actor context.

## Persistent verification matrix

| Control | Verified result | Accepted evidence |
| --- | --- | --- |
| PV-01 | Six expected collections and 14 expected indexes. The initial fixture census was zero. | Provisioning and readiness |
| PV-02 | Six authenticated identities with exact restricted grants. Audit update and deletion denials behaved as expected. | Readiness |
| PV-03 | Exceptional initialization created persistent identity state and audit evidence. Repeat initialization was denied. | Live business |
| PV-04 | Production Owner authentication issued a trusted context that the worker retained. | Live business |
| PV-05 | Revocation changed active state to revoked, incremented generation, and recorded the correlated audit event. | Live business |
| PV-06 | The revoked context was denied reads and writes on the tested protected paths. | Live business |
| PV-07 | Fresh Owner authentication was denied while revoked. | Live business |
| PV-08 | Exceptional recovery reactivated the same state document at a new generation and preserved earlier history. | Live business |
| PV-09 | The original context remained denied after recovery. | Live business |
| PV-10 | The protected write committed before the competing revocation. CPIS accepted the persisted outcome through historical reconciliation. | Original trace, independent inspection and reconciliation amendment |
| PV-11 | The retained stale context could not execute a subsequent protected write after revocation. | Revocation-first |
| PV-12 | A server WriteConflict 112 preceded a same-session retry. The original context was denied against the new generation and committed no protected write. | Revocation-first |
| PV-13 | The identity, Decision and Approval rollback scenarios observed audit writes, correlated aborts and unchanged independent snapshots. | Live business |
| PV-14 | The authorized Project Decision lifecycle succeeded, and revoked-context operations were denied. | Live business and corrected evidence review |
| PV-15 | The authorized Action Approval lifecycle, consumption, revocation, denial and database-clock expiration matched the expected state and audit. | Live business and corrected evidence review |
| PV-16 | The separately authorized Actor B state deletion preserved the complete history. Reinitialization was denied, and the state remained absent. | Capture, state deletion and history check |
| PV-17 | The linked restart preserved all 31 fixture identities and canonical BSON hashes. Fresh authentication for revoked Actor A was denied at generation 6, fence 20, with no context issued and unchanged state and audit. | Pre/post-restart manifests, suspension, restart, persistence and security check |
| PV-18 | The Cleaner committed exactly 31 approved fixture deletions. The independent post-cleanup check found zero documents in six collections and verified all 14 indexes. | Cleanup and post-cleanup |
| PV-19 | The enrolled MongoDB process received SIGTERM, shut down storage gracefully with exit 0, and released the listener. | Shutdown receipt and exact original log segment |
| PV-20 | The final offline review verified command correlation, resolved write outcomes, terminal replies, teardown, receipts and predecessor bindings. CPIS independently confirmed the 24-test suite and unchanged evaluator logic outside the synthetic tests. | Final verification record and synthetic fixture diff |

The historical implementation reported 699/699 offline assertions. The final historical evaluator suite passed 24/24 tests after the expiration fixture was brought into line with the accepted trace. These counts cover different verification layers. This documentation task reused the accepted results.

## Transaction reconciliation and findings

The six-phase review derived 32 committed fixture candidates. The approved PV-16 transaction deleted only Actor B's state, leaving 31 exact fixtures and retaining all seven identity audit events. The roster identity digest is `92276ee7b2a7d26faf48114ecb24a8a3562b95ee7da13d99923f1cabb69032e0`. The pre/post-restart manifest digest is `d6022a8b8c0ba264e7037de0739d4a4f23c516a92a41549bc7e236799e156f1a`. Cleanup committed the exact remaining roster in one transaction. The separately authorized Inspector check verified zero documents after cleanup. The accepted chain has no unresolved transaction outcome.

| Finding | Disposition and retained evidence |
| --- | --- |
| PV-10 historical execution | The original receipt remains exit 1 and the original journal retains its `UNKNOWN` classification. The Inspector independently confirmed the persisted outcomes. CPIS accepted reconciliation using the exact original evidence and the approved amendment. The original failed receipt remains part of the lineage. |
| CLEANUP authorization discrepancy | The recorded assignment and actual permit used `MB010-B-DB-AUTH-RECOVERY-CLEANUP-001`. CPIS subsequently raised `CLEANUP-002` as the expected identifier and accepted `CLEANUP-001` as executed for the post-cleanup handoff. The original permit, journal, receipt and authorization identifiers remain in the accepted record. The governance finding remains recorded. |
| PV-03 and PV-15 evidence review | The accepted reviewers account for the nested repeat-denial evidence and two ordered approval attempts in the expiration transaction. The final fixture update covers the clean commit, missing or unclean commit, and wrong database clock. Non-test evaluation logic stayed byte-for-byte identical in the final suite copy. |
| Historical PREP | Actual historical consumption remains indeterminate. The Owner recorded an administrative charge of 47 seconds and a prospective 133-second balance at that decision boundary. The actual remaining PREP allocation is uncertified. |

FIND-002, FIND-004 and INC010-010 retain their earlier CPIS dispositions.

## Resource accounting

| Phase | Ceiling (s) | Settled reservations | Charged (s) | Available (s) |
| --- | ---: | ---: | ---: | ---: |
| DB-LIVE | 1200 | 12 | 165 | 1035 |
| DB-PERSIST | 300 | 5 | 19 | 281 |
| DB-FINAL | 300 | 3 | 15 | 285 |

The operational ledger contains 20 settled reservations with no outstanding hold. The 30-second shutdown hold settled at 3 seconds against the measured 2.995-second end-to-end operation. The PREP ceiling was 180 seconds. Historical PREP and the administrative charge are separate from the measured operational ledger. Execution ceilings are admission limits. Live driver retries, synchronous I/O and teardown can affect elapsed time.

## Evidence and security limits

The [repository SHA-256 manifest](evidence/MB-010-B/SHA256SUMS.txt) pins the documentation, `AGENTS.md`, all 21 functional candidate paths and the retained non-secret records. The evidence folder holds all 18 original acceptance seals, the accepted fixture roster, the PV-10 reconciliation amendment, the [final verification record](evidence/MB-010-B/FINAL-VERIFICATION.json) and the shutdown settlement. The [upstream inventory](evidence/MB-010-B/UPSTREAM-SHA256SUMS.txt) pins existing evidence manifests under `~/Desktop/CPIS-Recovery/MB010-B-Verification/`. It locates the original command and worker journals, execution receipts, accepted test-only diff and exact shutdown log without duplicating them in the repository. These are historical records for review.

Persistent verification used a dedicated authenticated loopback MongoDB replica set with restricted test identities. The exceptional audit attribution identifies a mechanism and cannot identify the individual who supplied its credential. The retained-history guard was verified against the tested actor and history. Threats involving privileged modification of both state and audit require separate controls. Emergency stop, deployment-wide identity enforcement, general restricted actor authentication, new HTTP surfaces, failover, load and production readiness remain outside the verified scope.

## Exact candidate integration scope

Future integration review covers the 21 pinned `server/src/` paths below, `docs/README.md`, `docs/roadmap/02-MIGRATION-BACKLOG.md`, this verification page and the exact `docs/testing/evidence/MB-010-B/` inventory. The 21 functional paths were matched to the recovered historical source pins in this worktree and in the separate preservation copy. The base commit alone does not identify the candidate bytes. Any integration requires separate authorization.

| Existing files changed relative to the base commit (11) | New functional files (10) |
| --- | --- |
| `governance/identityContext.ts` | `governance/identitySecurity.policy.ts` |
| `governance/permissionRegistry.ts` | `models/identitySecurity.model.ts` |
| `middleware/ownerAuthorization.middleware.ts` | `models/identitySecurityEvent.model.ts` |
| `repositories/projectDecision.repository.ts` | `repositories/identitySecurity.repository.ts` |
| `scripts/verifyActionApprovals.ts` | `repositories/identitySecurityEvent.repository.ts` |
| `scripts/verifyGovernanceRollback.ts` | `scripts/identitySecurityRecovery.ts` |
| `scripts/verifyIdentityAuthorization.ts` | `scripts/verifyIdentitySecurity.ts` |
| `scripts/verifyScopeAuthorization.ts` | `services/identitySecurity.service.ts` |
| `services/actionApproval.service.ts` | `types/identitySecurity.types.ts` |
| `services/projectDecision.service.ts` | `types/identitySecurityEvent.types.ts` |
| `types/identity.types.ts` | |
