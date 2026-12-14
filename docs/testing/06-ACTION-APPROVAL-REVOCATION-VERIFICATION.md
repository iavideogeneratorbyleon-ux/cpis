# MB010-A — Action Approval Revocation verification

## Disposition

Verified in the Developer A worktree on `feature/mb010-action-approval-revocation`, based on `bc79baf9f184cbfab3d8292054f6409fb14f82f5`. Formal integration and closure remain pending. The [SHA-256 inventory](evidence/MB-010-A/SHA256SUMS.txt) identifies the eleven reviewed working-tree files, AGENTS.md, and retained evidence. The base commit alone does not identify those working-tree bytes.

## Verified behavior

The service permits only the trusted Owner with `action_approval:revoke` and access to the resource scope to revoke an approval. The only added transition is `approved -> revoked`. Revoked approvals are terminal. The conditional update enforces eligibility with the database clock and records `revokedBy` and `revokedAt`. The same transaction saves the state change and its `action_approval_revoked` event, including the approval fingerprint.

The bounded two-contender scenario observed revoke win, consume return the expected conflict after a driver retry, and one terminal audit event. The controlled rollback observed tentative state and audit writes, a correlated clean abort, and unchanged independent state. Pending and approved expiration and revoked terminal behavior were covered. The restart check observed four approvals and eleven events and compared approval A and its complete event history to the sealed pre-restart snapshot.

The restricted Cleaner deleted exactly the eleven sealed audit events and four sealed approvals in one transaction with a correlated clean commit. Independent post-cleanup verification found both collections empty and all four enrolled indexes intact. The verified dedicated process then received one SIGTERM, logged a graceful exit, and released its listener.

## Accepted verification

| Evidence category | Accepted result |
| --- | --- |
| Functional offline assertions | 491/491 |
| Original harness diagnostic cases | 85/85 |
| Cleanup successor diagnostic controls | 30/30 |
| Supervisor diagnostic controls | 10/10 |
| Persistent verification controls | 32/32 |
| Controlled shutdown controls | 6/6 |
| Remaining fixture documents | 0 |
| Preserved indexes | 4/4 |

TypeScript no-emit compilation passed in the accepted offline baseline. These categories have separate denominators.

## Findings and incidents

Only dispositions supported by the accepted record are listed as closed. Corrective evidence does not itself close a finding.

| Item | Disposition | Evidence |
| --- | --- | --- |
| CPIS-FIND-010-001 | Closed | MB010-A-VER-001 |
| CPIS-FIND-010-002 | Closed, verified offline | MB010-A-VER-002 post-lookup policy binding |
| CPIS-FIND-010-003 | Closed, verified offline | MB010-A-VER-002 partial setup cleanup |
| CPIS-FIND-010-004 | Final closure not established | DB-002-R1 timeout evidence and DB-FIX-001 HC03 |
| CPIS-FIND-010-005 | Conditional | Written recovery procedure and DB-FIX-001 HC06 |
| CPIS-FIND-010-006 | Closure not established | DB-FIX-001 HC01 manifest round trip |
| CPIS-FIND-010-007 | Closure not established | DB-FIX-001 HC02 journal failure containment |
| CPIS-FIND-010-008 | Closure not established | DB-FIX-001 HC03 aligned watchdog |
| CPIS-FIND-010-009 | Closure not established | DB-FIX-001 HC04 interruption admission hold |
| CPIS-FIND-010-010 | Closure not established | DB-FIX-001 HC05 correlated command evidence |
| CPIS-FIND-010-011 | Closure not established | DB-FIX-001 HC07 full event histories |
| CPIS-FIND-010-012 | Closure not established | DB-FIX-001 HC06 incremental evidence |
| CPIS-FIND-010-013 | Closure not established | DB-FIX-001 HC08 teardown and external exit gate |
| CPIS-FIND-010-014 | Closure not established | DB-FIX-001 HC09 separate race outcomes |
| CPIS-FIND-010-015 | Closure not established | DB-FIX-002 repeated signal handling |
| CPIS-FIND-010-016 | Closure not established | DB-FIX-002 transaction-bound winner commit |
| CPIS-FIND-010-017 | Closure not established | DB-FIX-002 manifest acceptance, ARC-003 external gate, accepted cleanup evidence |
| CPIS-FIND-010-018 | Closure not established | DB-FIX-002 finalization deadline checks |
| CPIS-FIND-010-019 | Closure not established | DB-FIX-003 sanitized per-attempt failures, accepted live evidence |
| CPIS-FIND-010-020 | Closure not established | DB-FIX-003 clean commit and abort reply classification, accepted live and cleanup evidence |
| CPIS-INC-010-003 | Resolved with limitations | Development references verified. Historical tool-reference digest discrepancy remains unexplained. |
| CPIS-INC-010-004 | Closed, verified | Complete original harness source transferred |
| CPIS-INC-010-005 | Closed | Compatible restart permit and accepted PERSIST-001-R1 |
| Initial POST-CLEANUP authorization mismatch | Recovered; no separate incident ID recorded here | Compatible AUTH-008 and accepted POST-CLEANUP-001-R1 |

| CPIS-FIND-010-021 | Closed offline, with limitations | Technical Direction disposition. Offline acceptance does not establish live behavior for the finding. |
| CPIS-FIND-010-022 | Closed offline, with limitations | Technical Direction disposition. Offline acceptance does not establish live behavior for the finding. |
| CPIS-FIND-010-023 | Closed offline, with limitations | Technical Direction disposition. Offline acceptance does not establish live behavior for the finding. |
| CPIS-INC-010-006 | Open | Technical Direction disposition. |
| CPIS-INC-010-007 | Open | Technical Direction disposition. |
| CPIS-INC-010-008 | Resolved operationally | Technical Direction disposition. |

## Evidence and limits

The [archive inventory](evidence/MB-010-A/SHA256SUMS.txt) pins the original LIVE producer, separate CLEANUP successor, exact external supervisor, sealed journals, enrollments, and execution permits. Historical permits and source are review evidence and confer no authority to execute. The restart, post-cleanup, and shutdown results came from accepted execution reports. No restart or shutdown journal has been manufactured. Originals remain in their existing temporary locations.

The live run used a dedicated authenticated loopback replica set with separate restricted Runner and Cleaner identities. Final shutdown reported log exitCode 0, no remaining listener, and unchanged data directory and evidence. These results establish the tested scenario on the dedicated deployment. They do not establish production readiness, failover, load behavior, deterministic driver retries, or deployment-wide restricted actor authentication. Restart did not compare B, C, and D individually or recheck the tentative rollback event ID.

Persistent identity revocation, emergency stop, integrated security enforcement, and broader SEC-03 treatment remain outside MB010-A. The current identity-context invalidation is process-local. MB010-B requires separately approved identity lifecycle and persistence contracts. Formal MB010-A closure awaits reviewed integration of the exact source and evidence baseline and explicit acceptance.
