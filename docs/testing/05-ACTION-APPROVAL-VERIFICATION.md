# MB-009 — Action Approval verification

## Disposition and scope

MB-009 is OPEN. Technical Direction accepted the reviewed implementation
and the principal verification below. Durable documentation, authorized
repository integration, and explicit closure acceptance are separate
requirements. The service supports persistent request, read, approval,
rejection, cancellation, and consumption. Revocation, HTTP endpoints,
underlying action execution, and production rollout are outside this scope.

The accepted traceability basis is MB009-REMOTE-CLOSE-001. The
[roadmap and SEC-02 entry](../roadmap/02-MIGRATION-BACKLOG.md)
establish the objective. Detailed criteria come from the approved task
packages listed below. Historical planning tables retain their original
dispositions.

## Verified source baseline

Central workspace: `/Users/leonsuarez/Desktop/cpis`.
Branch: `feature/governance-audit-trail`.
HEAD: `c7e66f63d41e5829ff50461ea5ed58c0711b270a`.

The verified implementation included the modified F1 types file and
untracked F2 service file. Their bytes and the AGENTS.md baseline are
identified in the [hash inventory](evidence/MB-009/SHA256SUMS.txt).
HEAD alone does not identify the transferred working-tree bytes.

## Acceptance traceability

| Approved source | Requirement and implementation | Accepted evidence | Status |
|---|---|---|---|
| MB009-TP-A.1 domain and fingerprint contracts | Lifecycle and event types in `server/src/types/actionApproval*.types.ts`, explicit transitions in `server/src/governance/actionApprovalTransition.policy.ts`, and canonical v1 SHA-256 in `server/src/governance/actionFingerprint.policy.ts`. | INT-003 Action Approval regression and DB-004 L01/L05. | Satisfied |
| CPIS-CHG-007-TP-A.1 and MB009-TP-A.2 | Persistent JSON and scope integrity in `server/src/governance/persistentData.policy.ts`, `server/src/governance/scopeRegistry.ts`, and the fingerprint policy. Mixed parameters in `server/src/models/actionApproval.model.ts`. | INT-003 Unicode, BSON-key, limits and ordering checks. DB-004 representative nested BSON fixture. | Satisfied |
| MB009-TP-C.3 and MB009-TP-B.3 §§6, 9–10 | Trusted identity, permission, scope, and requester rules in `server/src/governance/identityContext.ts`, `server/src/governance/scopeAuthorization.policy.ts`, `server/src/governance/actionApprovalAuthorization.policy.ts`, and the service. | INT-003 identity, scope and service suites. DB-004 L01/L03/L05. Restricted grant and actor cases rely on offline simulation. | Satisfied in reviewed scope |
| MB009-TP-A.2 §§4–6 and MB009-TP-B.3-R1 | Service operations in `server/src/services/actionApproval.service.ts`, transaction-aware repositories in `server/src/repositories/actionApproval.repository.ts` and `server/src/repositories/actionApprovalEvent.repository.ts`, and audit schema in `server/src/models/actionApprovalEvent.model.ts`. | INT-003 G08 and DB-004 L01–L04/L06–L07. | Satisfied |
| MB009-TP-A.2-R1 A2-F01 and A2-F07 | Database-clock expiration, requester predicate, and conditional single use in the approval repository and service. | INT-003 G08 and DB-004 L04/L07. | Satisfied in tested scenarios |
| MB009-TP-B.3-R2 and MB009-REMOTE-INT-003 | Synchronous consumption snapshot, deferred validation, and retry reauthorization in the service. | INT-003 G09, 204/204. DB-004 verified normal live consumption. | Satisfied |
| MB009-REMOTE-DB-003 through DB-005 and CLOSE-001 | Isolated authenticated target, manifest-constrained cleanup, and verified process shutdown. | DB-004 56/56, DB-005 4/4, CLOSE-001 shutdown. | Satisfied operationally |
| AGENTS.md §§10–11 and accepted Technical Direction decisions | Durable evidence, authorized repository integration, and explicit closure. | Reviewed source and accepted reports. This document prepares durable evidence. | Partial. Formal integration and closure remain pending. |

## Central offline verification

MB009-REMOTE-INT-002 central compilation exited 0 under Node.js 26.13.0,
TypeScript 7.0.2, and Mongoose 9.13.2. The initial G08 run failed because
the tsx export rejected the scoped-grant substitution. INT-003 confirmed
that the actual policy retained the global grant under tsx and saw the
foreign grant under the in-memory CommonJS loader. The original harness
expectations then passed under that loader.

CPIS-FIND-009-001 arose when caller-owned input changed across await or
retry. The corrected service validates the original representation, copies
it synchronously, and reuses the private snapshot. It defers payload
errors until after scoped authorization and independently verifies the
stored and supplied fingerprints. G09 confirmed the correction offline.

| Principal evidence | Assertions |
|---|---:|
| Existing identity, scope, and approval regressions | 575/575 |
| G08 focused service | 370/370 |
| G09 snapshot regression | 204/204 |
| Central offline subtotal | 1,149/1,149 |
| DB-004 live functional | 56/56 |
| DB-005 separately authorized cleanup | 4/4 |
| Accepted principal total | 1,209/1,209 |

Earlier 958 offline assertions are superseded for this total. The 19
loader checks, 48 offline diagnostic assertions, 10 binding-gate
assertions, and readiness and integrity checks are auxiliary. None are
added to the principal total. No suite was rerun for this record.

## Live verification and cleanup

The isolated target was MongoDB 8.2.2, authenticated single-member replica
set `cpis_mb009_rs009`, at `127.0.0.1:50693`, database `cpis`.
The dedicated Runner and Cleaner used distinct least-privilege roles.
See [database architecture](../architecture/02-DATABASE-ARCHITECTURE.md).

| Group | Result | Accepted observation |
|---|---:|---|
| L01 | 10/10 | Request and linked audit persisted. |
| L02 | 8/8 | Approval state and audit persisted. |
| L03 | 6/6 | Rejection and cancellation persisted. |
| L04 | 8/8 | Two contenders yielded one consumption and one conflict. Subsequent consumption was denied. |
| L05 | 8/8 | Scoped query and fingerprint integrity passed. |
| L06 | 6/6 | The tentative approval update and audit insert rolled back after the controlled error. |
| L07 | 10/10 | Pending and approved expiration committed their audit before returning conflict. |
| L08 | 4/4 | Exact transactional cleanup and zero remaining fixtures. |

DB-004 exited 0 in 60.883 s. The accepted report recorded five approval
fixtures, twelve audit events, and twenty-four committed functional
document changes. Two tentative changes rolled back. Driver retry and
wire operation counts were not measured. DB-005 exited 0 in 0.744 s,
deleting twelve enumerated events and five approvals in one transaction.
A separate read-only check verified zero remaining fixtures and intact
collections and indexes. CLOSE-001 sent one SIGTERM to the verified
process and observed shutdown and listener release within 0.610 s.

One local member, one two-contender race, and one controlled rollback
were tested. The results do not establish production readiness, failover,
load behavior, or deterministic live transaction retry. Operational
restricted actor authentication, revocation, and emergency stop remain
outside this verification. Additional direct cost was USD 0.00.

## Evidence and execution boundaries

- [Archived harness](evidence/MB-009/live-verification.cjs) and
  [synthetic fixture manifest](evidence/MB-009/fixture-manifest.jsonl)
  are byte-identical copies of the accepted evidence.
- The harness pins the central workspace, exact HEAD and working tree,
  Node.js 26.13.0, TypeScript 7.0.2, Mongoose 9.13.2, the private target
  enrollment under `/private/tmp/cpis-mb009-local-rs009/`, and the
  original recovery directory. The run and cleanup modes have separate
  authorization and identities. Approved launchers supplied connection
  material privately and streamed the harness to Node with
  `--import tsx --input-type=commonjs` from the central server directory.
- The archived harness is historical evidence. It grants no execution
  permission. The enrolled process is stopped. An authorized restart
  requires verified re-enrollment. An old-pin manifest requires
  separate reconciliation. No secrets, data files, or raw logs are
  retained here.
- Original evidence, the original review diff, and recovery copies stay
  in their temporary locations. See the hash inventory. Their continued
  availability is a residual risk.
- See [project experiences](../memory/02-PROJECT-EXPERIENCES.md) for
  verified lessons. Formal closure requires acceptance of this record,
  an authorized repository integration baseline, and an explicit Owner
  closure decision. This record does not authorize those steps.
