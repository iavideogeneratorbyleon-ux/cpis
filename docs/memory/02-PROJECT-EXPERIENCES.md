# Project experiences — initial register
## E-001 — TS2339 missing approveDecision
Observed: controller compilation failed because method was not recognized. User reported service file had not been saved. Resolution: save file; resume compilation. Lesson: check saved files and exact method names before changing contracts. No code correction required according to user report.

## E-002 — Empty testDecisionId
Observed: Postman variable existed without value. Recommended recovery: query existing cpis-test decision and copy its ID instead of creating a duplicate. Exact recovery action not independently confirmed; subsequent approval succeeded. Lesson: inspect environment and existing records first.

## E-003 — OWNER_UNAUTHORIZED during test 14
Observed: 401 and 0/6 tests. User restarted server; next response passed 6/6 and showed approved status and project-owner. Likely cause: stale environment variables; exact cause not proven. Lesson: restart after environment changes before editing middleware.

## Future persistence
Store context, symptom, diagnosis confidence, resolution, verification evidence and reusable lesson. Collection project_experiences is planned; this file is not evidence of its implementation.

## Governance and security experiences

### E-004 — Postman Vault domain restrictions

Source: CPIS-CHG-002.

Observation:
An authorized approval request initially returned 401
while using a Vault credential with an incompatible
domain configuration.

Resolution:
The Vault domain configuration was corrected for
http://localhost and the authorized request succeeded.

Lesson:
Verify credential delivery and domain restrictions
before changing authentication code.

Status: Verified.

### E-005 — Local environment file permissions

Source: CPIS-CHG-003 / SEC-F001.

Observation:
The runtime .env file initially had mode 644.

Resolution:
Permissions were restricted to mode 600 and verified.

Lesson:
Git exclusion does not provide local filesystem
access protection.

Status: Verified.

### E-006 — MongoDB Atlas authorization error 8000

Source: CPIS-CHG-003 / SEC-V05.

Observation:
Atlas returned error code 8000 for an unauthorized
database operation.

Resolution:
The sanitized error message confirmed authorization
denial.

Lesson:
Do not classify every error 8000 as authorization
failure. Validate the error message and operation.

Status: Verified.

### E-007 — Shared infrastructure network restrictions

Source: CPIS-CHG-003 / SEC-F003.

Observation:
The Atlas network access list allowed 0.0.0.0/0.

Resolution:
The unrestricted entry was removed after owner
authorization. Fresh CPIS and Cempai.ai database
connections succeeded.

Lesson:
Shared infrastructure changes require impact analysis
across all affected applications.

Status: Verified at database connection level.

### E-008 — Automatic Mongoose administration

Source: CPIS-CHG-003 / SEC-F002.

Observation:
The original connection configuration did not explicitly
disable automatic collection and index management.

Resolution:
autoIndex and autoCreate were set to false.
Existing required indexes were verified in Atlas.

Lesson:
Restricted runtime identities require explicit
separation of application operations and database
administration.

Status: Configuration and startup verified.

### E-009 — Transactional least privilege compatibility

Source: CPIS-CHG-003 / SEC-F002.

Observation:
Transactional approval and rollback needed verification
under the restricted database identity.

Resolution:
Successful approval and controlled rollback were
verified using cpis_runtime.

Rollback verification completed 13/13 reported checks
with exit code 0.

Lesson:
Broad readWrite privileges are unnecessary for the
currently implemented transactional governance flow.

Limitation:
The controlled failure occurs before event insertion.

Status: Verified within the tested scenario.

### E-010 — Controlled runtime credential replacement

Source: CPIS-CHG-003 / F002-09.03.

Observation:
Permanent credential replacement required preservation
of connection parameters and unrelated environment
variables.

Resolution:
The replacement identity was validated before an atomic
local file replacement using a protected temporary file.

The resulting .env retained mode 600.

Lesson:
Validate replacement credentials before modifying
persistent runtime configuration.

Status: Verified.

### E-011 — Endpoint verification against source

Source: CPIS-CHG-003 / F002-09.04.

Observation:
A verification request used /health and returned 404.

Resolution:
Source inspection confirmed /api/health as the
implemented endpoint. The corrected request returned 200.

Lesson:
Verify exact endpoint contracts before executing
tests. Do not modify application code to accommodate
an incorrect verification request.

Status: Verified.

### E-012 — Controlled legacy identity retirement

Source: CPIS-CHG-003 / F002-09.05.

Observation:
The obsolete cpis_user identity retained broader
privileges than required by the runtime.

Resolution:
Tracked repository references, runtime configuration
and owner-confirmed external dependencies were reviewed.

The identity was retired with explicit authorization.

Subsequent health and persistent decision requests
returned HTTP 200.

Lesson:
Verify replacement functionality and dependencies before
retiring privileged credentials.

Limitation:
External dependency absence was confirmed by the owner,
not independently inspected across all external systems.

Status: Verified within the declared scope.

## Identity and authorization experiences

Change: CPIS-CHG-004.
Work package: MB-007.
Date: 2026-12-09.

These experiences record observed implementation,
verification results, operational incidents and
reusable lessons.

They are not independent architectural approvals.

### E-013 - Service-Level Authorization Gap

Source: CPIS-CHG-004 / ID-F001.

Observation:
The original approval service accepted a standalone
approver identifier and depended on HTTP middleware
for authentication.

An internal service consumer could bypass that HTTP
authorization boundary.

Resolution:
Protected services were updated to require a trusted
AuthorizationContext and independently enforce
their required permissions.

Lesson:
Authentication at the HTTP boundary is insufficient
when protected services can also be invoked by
internal consumers.

Limitation:
The architectural gap was identified through source
inspection. No actual unauthorized exploitation was
demonstrated.

Status: Remediation implemented and verified.

### E-014 - Runtime Context Integrity

Source: CPIS-CHG-004 / Identity Verification.

Observation:
A TypeScript identity contract alone does not
establish runtime authenticity.

Resolution:
Authorization contexts were associated with trusted
identities through a private in-memory WeakMap.

Deterministic tests verified rejection of missing,
fabricated, copied and invalidated contexts.

Lesson:
Type compatibility must not be confused with
runtime authority.

Limitation:
The context mechanism is not a security sandbox
against arbitrary code executing in the same
Node.js process.

Status: Verified within the tested boundaries.

### E-015 - Deterministic Permission Verification

Source: CPIS-CHG-004 / Permission Registry.

Observation:
The role and permission architecture required
verification before introducing operational agent
authentication.

Resolution:
Explicit permission assignments were evaluated
using deterministic identity and role tests.

Unknown roles, unknown permissions and inactive
identities were denied.

Lesson:
Authorization rules can be developed and verified
without invoking an LLM or creating operational
credentials for every future actor.

Limitation:
Contributor and observer identities were synthetic
test identities, not operational authenticated
HTTP actors.

Status: Deterministically verified.

### E-016 - Authorization Before Persistence

Source: CPIS-CHG-004 / VER-001.

Observation:
Rejecting an unauthorized operation is insufficient
if persistence access occurs before authorization.

Resolution:
All four protected service operations were tested
with missing, fabricated and invalidated contexts.

Persistence methods and session creation were
instrumented during deterministic verification.

The rejected operations produced no calls to the
instrumented persistence methods.

Lesson:
Negative authorization tests must verify the absence
of unauthorized side effects, not only error codes.

Limitation:
This verification applies to the instrumented
service operations, not arbitrary direct database
or repository access.

Status: Verified.

### E-017 - Incorrect Credential Selection

Source: CPIS-CHG-004 / HTTP-009B.

Observation:
A negative approval test was intended to use an
invalid owner credential.

The request instead contained the valid owner
credential.

The endpoint returned HTTP 200 rather than the
expected HTTP 401.

The negative test reported 0/3 assertions.

The test decision was approved and a corresponding
governance event was persisted.

Affected decision:

6b197ff2da0af075810f6054

Approval timestamp:

2026-12-09T16:31:00.551Z

Diagnosis:
The request used a valid credential. The observed
approval was consistent with the implemented
authorization policy.

No authorization defect was established by this
incident.

Lesson:
Before executing a negative authorization test,
verify the credential source, selected environment,
request headers and inherited authentication
configuration without exposing credential values.

Limitation:
The original test did not establish rejection of
an invalid credential.

Status: Operational incident confirmed.

### E-018 - Controlled Verification Recovery

Source: CPIS-CHG-004 / REC-001.

Observation:
The HTTP-009B incident changed the state of the
original verification decision.

Reusing that decision as a proposed record would
invalidate subsequent verification assumptions.

Resolution:
The original decision and its governance event
were preserved.

The Project Owner authorized creation of one
replacement verification decision.

Recovery decision:

6b1984cada0af075810f6056

The negative approval requests were repeated with
the intended credential conditions.

The authorized approval was subsequently verified.

Recovery governance event:

6b198726da0af075810f6057

No original record was deleted or reset.

Lesson:
Recover verification using explicitly authorized
test data rather than rewriting historical evidence
to obtain a passing result.

Successful recovery does not erase the original
failed test or operational incident.

Status: Authorized recovery verified.

### E-019 - Trusted Identity Attribution

Source: CPIS-CHG-004 / REC-001 / HTTP-013.

Observation:
Client-supplied identity fields must not determine
the authenticated proposer or approver.

Resolution:
The recovery creation request included identity
fields intended to test attribution protection.

The persisted proposedBy value corresponded to
the authenticated Project Owner.

Subsequent approval preserved proposedBy and
derived approvedBy and governance event actorId
from the trusted identity.

Lesson:
Separate descriptive client provenance from
authenticated actor attribution.

Verify persisted identity values rather than
relying exclusively on HTTP success responses.

Status: Verified through HTTP and persistence
evidence.

### E-020 - Historical Schema Compatibility

Source: CPIS-CHG-004 / HTTP-016.

Observation:
Historical decision documents were created before
the proposedBy field existed.

Resolution:
The new field was introduced without a schema-level
required constraint or default value.

Historical decision:

6b189fc4d79dbed7243fe865

The authenticated retrieval returned HTTP 200.

Historical compatibility verification completed
8/8 reported assertions.

The historical document did not acquire a fabricated
proposer identity.

Lesson:
New attribution requirements must distinguish
historical records from new application writes.

Do not invent historical provenance to satisfy a
new schema contract.

Status: Verified for the tested historical record.

### E-021 - Authorization Context Cleanup

Source: CPIS-CHG-004 / VER-005.

Observation:
Trusted HTTP authorization contexts require an
explicit lifecycle rather than indefinite validity.

Resolution:
The middleware invalidates its authorization
context and removes authorization locals when
the response finishes or closes.

Deterministic lifecycle verification added
12 reported checks.

Independent request contexts remained isolated
in the tested scenarios.

Lesson:
Temporary authorization should have an explicit
lifetime and cleanup mechanism.

Limitation:
Tests simulated response lifecycle events.

They did not establish cancellation of an executing
Express request or MongoDB transaction.

Status: Deterministically verified.

### E-022 - Transactional Identity Regression

Source: CPIS-CHG-004 / REG-002.

Observation:
Introducing authenticated proposer and approver
attribution could affect the existing transactional
governance flow.

Resolution:
The rollback verification script was extended
to validate trusted identity attribution and
preservation of the original decision.

Verification decision:

6b198aa26070c5a64bb4855a

Reported result: 18/18.
Process exit code: 0.

The original proposed decision remained preserved
and no approval governance event was persisted.

Lesson:
Security changes must be tested against existing
transactional invariants.

Limitation:
The controlled failure occurs before governance
event insertion.

It does not simulate a database outage or failure
after event insertion.

Status: Verified within the tested scenario.

### E-023 - Concurrent Approval Regression

Source: CPIS-CHG-004 / REG-003.

Observation:
Granular authorization and trusted identity
attribution must preserve concurrent approval
protection.

Resolution:
Two authenticated approval requests targeted
the same proposed decision.

Verification decision:

6b198ad3da0af075810f6058

Observed results:

- Request A: HTTP 200.
- Request B: HTTP 409.
- One persisted approval governance event.

Governance event:

6b198ad3da0af075810f6059

Reported result: 17/17.
Process exit code: 0.

Lesson:
Concurrency verification must include persisted
state, event uniqueness and actor attribution.

Limitation:
The result applies to the tested concurrent
approval scenario.

Status: Verified.

### E-024 - Restart and Persistence Verification

Source: CPIS-CHG-004 / REG-004.

Observation:
Successful in-process verification does not
establish persistence across backend restarts.

Resolution:
The backend was restarted.

The public health endpoint returned HTTP 200.

Authenticated retrieval verified the historical,
recovery, rollback and concurrent approval
decisions.

MongoDB Atlas inspection confirmed the expected
governance event presence or absence.

Reported result: 45/45 automated and manual
verification criteria.

Lesson:
Verify persistent state independently of the
process that originally produced it.

Limitation:
The restart checks did not independently compare
every historical timestamp or repeat every
database count operation.

Status: Verified within the recorded scope.

### E-025 - Untracked File Verification

Source: CPIS-CHG-004 / REG-001.

Observation:
The implementation included five new untracked
TypeScript files.

A standard git diff --check does not inspect
untracked file contents.

Resolution:
Tracked files were checked using git diff --check.

New files were separately inspected using
git diff --no-index --check against /dev/null.

Lesson:
Change verification must account for tracked,
staged and untracked files.

A clean tracked diff check does not establish
the integrity of every new file.

Status: Verification procedure applied.

### E-026 - Dependency Deprecation Warning

Source: Transactional governance implementation
and CPIS-CHG-004 regression review.

Observation:
The existing Mongoose approval repository uses
the new: true findOneAndUpdate option.

A deprecation concern was previously identified
for this option.

Disposition:
The existing repository option was preserved
during MB-007.

No dependency upgrade or unrelated repository
refactoring was introduced.

Lesson:
Separate dependency maintenance observations
from defects that block the authorized change.

Limitation:
No replacement option was implemented or
independently verified during MB-007.

Status: Open maintenance observation.
Not an MB-007 functional verification failure.

### E-027 - Working Directory Verification

Source: CPIS-CHG-004 / DOC-002A.

Observation:
A documentation update command was initially
executed from the server directory instead of
the repository root.

The shell returned:

no such file or directory

The intended documentation file was not written.

Resolution:
The working directory was corrected to the
CPIS repository root.

The documentation update was repeated and
the resulting Git diff was verified.

Lesson:
Commands that use repository-relative paths
must establish or verify their working directory
before performing writes.

Status: Verified.

## Experience register boundaries

E-013 through E-027 consolidate implementation
and verification experiences from CPIS-CHG-004.

These records must not be automatically promoted
to approved architectural decisions.

The operational incident in E-017 remains part
of the verification history despite the successful
recovery documented in E-018.

The Stage 07 regression quality gate completed
157/157 reported automated and manual criteria.

This aggregate does not represent 157 independent
test cases and does not erase earlier verification
incidents.

The project_experiences collection remains planned.

No automatic persistence or ingestion of these
documentation entries is authorized.

Evidence:

- [Identity and Authorization Verification](../testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [Project Decisions](01-PROJECT-DECISIONS.md)
