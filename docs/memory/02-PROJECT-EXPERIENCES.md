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

## Scope authorization and operational continuity experiences

Change: CPIS-CHG-005.
Work package: MB-008.
Date: 2026-12-09.
Documentation authorization: DOC-AUTH-001.

These entries consolidate observed implementation,
verification and operational experiences.

They distinguish verified behavior, controlled
simulation, operational incidents and remaining
limitations.

### E-028 - Scope Authorization Gap Identification

Source: CPIS-CHG-005 / Stage 01.

Context:

The existing identity and granular permission
foundation established who could perform an
operation but did not independently constrain
the resources accessible to that actor.

Observation:

Decision creation, individual retrieval,
collection retrieval and approval lacked
independent project and module authorization.

Collection counts could also expose information
outside an intended resource boundary.

Existing project filters were request parameters,
not authorization controls.

Resolution:

Introduce explicit trusted scope assignments,
deterministic scope evaluation and scope-constrained
repository operations.

Reusable lesson:

Audit resource authorization independently
from authentication and action permissions.

Include collection metadata, counts, pagination
and transactional updates in authorization audits.

Status: Identified, addressed and verified within
the implemented decision operation scope.

### E-029 - Trusted Scope Context Verification

Source: CPIS-CHG-005 / Stage 06.

Context:

Scope authority must originate from trusted
server-side authorization mechanisms.

Observation:

Client resource identifiers and independently
constructed scope objects must not establish
trusted service authorization.

Verification:

Trusted scope assignments were associated with
runtime-validated authorization contexts.

Deterministic verification exercised trusted,
fabricated and invalidated authorization contexts.

Context invalidation removes the associated
trusted identity and scope assignments.

The configured Project Owner receives an explicit
global scope assignment.

Reusable lesson:

Keep authorization assignments separate from
client-controlled resource identifiers.

Validate context provenance before accepting
authorization information.

Limitations:

Only the configured Project Owner currently
has operational authentication.

The in-memory context mechanism is not a
sandbox against arbitrary in-process code.

Status: Verified within the declared scenarios.

### E-030 - Invalid Scope and Default Deny Verification

Source: CPIS-CHG-005 / Stage 06.

Context:

Malformed scope grants can accidentally broaden
authorization if validation is incomplete.

Verification:

Deterministic tests exercised invalid grants,
empty grant collections, malformed resource
identifiers and unsupported scope structures.

A malformed grant invalidates the supplied
grant collection, including collections containing
an otherwise valid global grant.

Resource identifiers require exact matching
and reject wildcard markers.

Reusable lesson:

Validate the entire authorization grant
collection before evaluating resource access.

Do not silently discard malformed grants
and continue with remaining authority.

Global scope must not bypass resource
identifier validation.

Status: Verified within the deterministic
scope verification scenarios.

### E-031 - Cross-Project and Cross-Module Isolation

Source: CPIS-CHG-005 / Stage 06 / VER-007.

Context:

Module authorization must remain associated
with the project to which the module belongs.

Verification:

Controlled repository and service scenarios
exercised project-specific and project-and-module
scope grants.

Existing decisions in cpis, cpis-test and
cpis-security-test provided resource boundaries
for positive and negative retrieval scenarios.

A module name shared by different projects
did not independently establish access.

Cross-paired project and module grants did
not establish unintended cross-product access.

Reusable lesson:

Represent project-and-module authorization
as associated resource pairs.

Do not independently combine project lists
and module lists when evaluating grants.

Limitations:

Restricted scope grants were supplied through
controlled verification contexts.

The existing cpis-test fixtures did not provide
multiple populated modules within that project.

Operational restricted actor HTTP authentication
was not established.

Status: Verified within the recorded scenarios.

### E-032 - Scope-Constrained Filtering and Pagination

Source: CPIS-CHG-005 / Stage 06 / VER-006.

Context:

Filtering and pagination can disclose protected
information even when individual records are
correctly restricted.

Verification:

Controlled MongoDB repository tests exercised
authorized and incompatible project filters,
module filters, status filters and pagination.

Collection retrieval and count operations used
the same authorization and filter predicate.

The recorded pagination baseline contained
nine accessible decisions.

With a page limit of four, the observed
record counts were four, four, one and zero.

The approved subset contained six decisions,
with page counts of four, two and zero.

The tested pages preserved expected ordering
and did not duplicate decision identifiers.

Reusable lesson:

Apply authorization constraints before retrieval
and counting.

Verify total records, total pages, page contents
and incompatible filter behavior together.

Limitations:

Retrieval and counting remain separate
database operations.

Concurrent snapshot consistency was not
established by these tests.

Status: Verified within the recorded dataset
and pagination scenarios.

### E-033 - Resource Existence Confidentiality

Source: CPIS-CHG-005 / Stage 06 / VER-007.

Context:

Different responses for inaccessible and absent
resources may disclose protected resource existence.

Verification:

Controlled service scenarios compared requests
for existing decisions outside authorized scope
with requests for a nonexistent decision.

Both produced the same not-found error code,
message and status semantics after applicable
authorization prerequisites.

Invalid authorization contexts were rejected
before repository retrieval.

Reusable lesson:

Avoid distinguishing inaccessible resources
from nonexistent resources when that distinction
would expose protected information.

Keep authentication, permission and resource
existence failures independently defined.

Limitations:

Equivalent error responses do not establish
protection against timing or other side channels.

Restricted actor HTTP behavior was not
independently exercised.

Status: Verified at the controlled service
and repository boundaries.

### E-034 - Transactional Scope Defense in Depth

Source: CPIS-CHG-005 / Stage 06 / VER-008.

Context:

A service-level authorization check alone
does not establish that the persistence
operation remains resource constrained.

Verification:

Controlled transactional scenarios exercised
unauthorized service lookup and repository-level
approval attempts with incompatible scope grants.

Unauthorized service lookup did not reach
decision update or governance event creation.

Repository approval attempts with incompatible
project, module and cross-paired grants did not
modify the protected fixture.

Authorized transactional approval preserved
the expected resource identifiers and created
one associated governance event.

Decision identifier:

6b19e9479e4391ddbc98ab77

Governance event identifier:

6b19e9ad4ee101d1a6829342

Subsequent independent verification confirmed
the persisted decision and event.

Reusable lesson:

Constrain both transactional retrieval and
conditional updates using authorized resource
predicates.

Verify decision state and audit evidence
together.

Limitations:

Restricted grants were exercised through
controlled verification mechanisms.

The positive approval scenario does not
independently establish rollback behavior.

Status: Verified within the recorded
transactional scenarios.

### E-035 - Scope Reevaluation During Simulated Transaction Retry

Source: CPIS-CHG-005 / Stage 06.

Context:

A transaction callback may be executed again
after a retryable transaction failure.

Authorization established before the original
callback must not automatically authorize
subsequent callback executions.

Verification:

Deterministic verification simulated transaction
callback reexecution after trusted scope authority
was no longer available.

The subsequent callback reevaluated authorization
and rejected the operation before another
repository lookup.

Session cleanup was also exercised.

Reusable lesson:

Reevaluate permission and resource authorization
inside retryable transaction callbacks.

Do not rely exclusively on authority resolved
before opening a transaction session.

Limitations:

The retry scenario was simulated.

An actual MongoDB driver-triggered retry
with changing authorization was not demonstrated.

Immediate revocation and cancellation of
already executing operations remain planned.

Status: Verified through controlled simulation.

### E-036 - Transactional Rollback and Concurrency Regression

Source: CPIS-CHG-005 / Stage 07 / REG-004 and REG-005.

Context:

Scope authorization changes must preserve
the previously established transactional
governance guarantees.

Verification:

The existing rollback and concurrency scripts
were inspected before execution.

The Project Owner explicitly authorized the
required persistent test fixtures and operations.

Rollback verification completed 18/18 criteria.

Rollback decision identifier:

6b19ec07fc6c0fc165fa836f

A controlled governance event creation failure
occurred after the transactional decision update.

The decision returned to its original proposed
state and no associated approval event persisted.

Concurrent approval verification completed
17/17 criteria.

Concurrent decision identifier:

6b19ed1ccd328898aec96186

Governance event identifier:

6b19ed1ccd328898aec96187

Two concurrent HTTP approval requests produced
one successful response and one conflict.

Exactly one associated approval event persisted.

Reusable lesson:

Repeat relevant transactional regression tests
after authorization changes.

Inspect scripts and identify persistent side
effects before authorizing execution.

Do not repeat database-writing tests merely
to reconstruct conversational context.

Limitations:

The rollback failure was deliberately injected
before governance event insertion.

The concurrency test exercised the configured
Project Owner, not independent restricted actors.

The Mongoose new option deprecation warning
remains a maintenance observation.

Status: Verified within the recorded scenarios.

### E-037 - Effective Process Restart Verification

Source: CPIS-CHG-005 / Stage 07 / REG-006.

Context:

Restart and persistence verification requires
evidence that the original runtime process
has actually been replaced.

Observation:

An initial server startup message was received,
but subsequent process inspection showed that
the original backend process remained active.

Original backend PID:

65019

The initial startup output did not establish
an effective process restart.

Resolution:

Inspect process identity, start time, parent
process, working directory and listening port.

Complete controlled process recovery before
accepting post-restart evidence.

The subsequently verified backend process
had PID 9236.

The new process served the expected health
endpoint and authenticated decision requests.

Reusable lesson:

Do not accept startup logs alone as evidence
of an effective runtime restart.

Verify that the original process is no longer
serving the application and that a new process
has assumed the expected runtime responsibility.

Limitations:

The original unsuccessful shutdown cause
was not determined.

A graceful database connection shutdown
was not independently demonstrated.

Status: Effective restart verified.

### E-038 - Controlled Process Group Recovery

Source: CPIS-CHG-005 / Stage 07 / REG-006D.

Context:

Normal termination attempts did not stop
the original development server process.

Observation:

Process inspection identified the npm,
watcher and backend process hierarchy.

The verified process group was 64994.

Its observed members were:

- 64994
- 65006
- 65019

Resolution:

The Project Owner explicitly authorized
SIGTERM for the identified process group only.

Process group membership and backend start
time were checked again before termination.

Subsequent inspection confirmed that the
identified group was no longer active and
that the listening port had been released.

A new backend process was then started
and verified.

Reusable lesson:

Identify the exact process hierarchy before
performing termination operations.

Prefer normal shutdown procedures first.

Require explicit authorization for targeted
process termination when normal shutdown fails.

Revalidate process identity immediately
before execution.

Do not reuse historical process identifiers
as current operational targets.

Limitations:

The cause of the failed normal shutdown
remains undetermined.

SIGTERM delivery does not by itself establish
graceful application or database cleanup.

The authorization was specific to the
recorded process group and was consumed.

Status: Operational recovery verified.

### E-039 - Independent MongoDB Atlas Verification

Source: CPIS-CHG-005 / Stage 07 / REG-006.

Context:

Application API responses alone do not provide
independent persistence evidence.

Verification:

The Project Owner enabled ChatGPT access
to MongoDB Atlas for consultation.

Read-only queries were used to inspect
selected CPIS decision and governance records
before and after the effective backend restart.

The observed collection totals remained:

- project_decisions: 14.
- project_governance_events: 8.

Four selected decisions and two associated
governance events were compared.

The selected records represented authorized
scope approval, rollback, concurrent approval
and a protected historical architecture decision.

The compared documents remained unchanged
across the effective restart.

Authenticated API recovery subsequently
completed 47/47 acceptance criteria.

Reusable lesson:

Use independent persistence inspection when
available to corroborate application behavior.

Verify actual process replacement before
classifying database evidence as post-restart.

Distinguish selected-record comparisons from
complete database integrity verification.

Limitations:

The comparisons did not cover every document
in the collections.

Independent queries did not establish a
single concurrent database snapshot.

The connector's effective write permissions
were not independently audited.

No database writes were requested through
the connector.

The ChatGPT connector is an external
collaboration capability, not an implemented
CPIS Engine integration.

Status: Independent selected-record persistence
and authenticated recovery verified.

### E-040 - GitHub-Assisted Documentation Retrieval

Source: CPIS-CHG-005 / Stage 08 / DOC-001.

Context:

Repeated manual document retrieval increases
Project Owner interaction overhead and can
introduce unnecessary context duplication.

Verification:

The Project Owner enabled GitHub consultation
for the CPIS repository.

Documentation was retrieved directly from
the repository using the known baseline commit:

5cb58279ba09b88802c1718143929329fffd1368

Nine document retrievals supported the
documentation baseline audit.

Local repository inspection independently
established the active branch, local HEAD,
document inventory and visible working tree state.

Reusable lesson:

Use targeted, commit-specific document
retrieval when reliable repository access
is available.

Preserve source provenance and distinguish
versioned repository content from local
uncommitted changes.

Avoid requesting manual copies of documents
that can be reliably retrieved directly.

Limitations:

Commit-specific retrieval does not establish
the current remote branch HEAD.

Remote repository access does not expose
uncommitted local implementation changes.

The ChatGPT GitHub connector is not the
planned CPIS local repository bridge.

No repository write, commit, push or merge
was requested through the connector.

Status: Verified as an external collaboration
and documentation retrieval capability.

### MB-008 experience register boundaries

E-028 through E-040 document observed
experiences from CPIS-CHG-005.

The experiences preserve the distinction
between deterministic tests, controlled
simulation, real database verification,
HTTP verification and operational recovery.

Stage 06 completed 259/259 reported
principal acceptance criteria.

Stage 07 completed 297/297 reported
principal acceptance criteria.

The combined 556/556 aggregate includes
automated assertions and manual criteria.

It does not represent 556 independent
automated test cases.

Supplementary inspection and recovery
evidence remains separately classified.

These results do not establish production
security certification or complete database
integrity.

The project_experiences collection and
automated experience ingestion remain
future capabilities.

These records must not be automatically
imported into MongoDB.

No additional database-writing verification
or paid LLM execution is authorized by
this document.

Supporting evidence:

- [Project Decisions](01-PROJECT-DECISIONS.md)
- [Security and Authorization](../governance/03-SECURITY-AND-AUTHORIZATION.md)
- [System Architecture](../architecture/01-SYSTEM-ARCHITECTURE.md)

The dedicated MB-008 verification document
and operational checkpoint remain planned
deliverables of Stage 08.

## MB-009 verification and remote operations experiences

### E-041 - Consumption payload stability

Source: MB009-REMOTE-INT-001 and MB009-TP-B.3-R2.

Context: Caller-owned nested data could change after invocation.

Verification: Suspended lookup and retry probes changed the payload
seen by the original service. Synchronous validated copying fixed
the issue. The central R2 targeted suite passed 204 assertions.

Reusable lesson: Validate before copying untrusted data. Capture
before awaiting, and preserve resource authorization precedence.

Limitations: Mutation and forced retry were verified offline.

Status: Verified as CPIS-FIND-009-001.

### E-042 - Loader-dependent verification bindings

Source: MB009-REMOTE-INT-002 and MB009-REMOTE-INT-003.

Context: A focused scope assertion failed after a loader change.

Verification: The tsx export rejected the substitution, so the scoped
fixture never reached the policy. Under the in-memory CommonJS loader
the actual policy received the foreign grant and denied the resource.
The unchanged harness then passed. A later tsx probe confirmed that
the actual service could reach a substituted audit repository method.

Reusable lesson: Observe the binding consumed by the real policy or
service, including both allow and deny outcomes where applicable.

Limitations: The results apply to the tested imports and loaders.

Status: Verified loader-induced false negative.

### E-043 - Isolated authenticated verification and cleanup

Source: MB009-REMOTE-DB-003 through MB009-REMOTE-DB-005.

Context: Live verification needed transactions and disposable fixtures.

Verification: A pinned loopback replica set used separate least-privilege
Runner and Cleaner identities. A completed manifest tied twelve events
to five approvals. The Cleaner removed those exact records in one
transaction. Both collections and their indexes remained intact.

Reusable lesson: Separate application writes from cleanup privileges.
Require exact fixture ownership and reconcile the manifest before deletion.

Limitations: A single local member does not measure failover or load.

Status: Verified on the isolated target.

### E-044 - Dedicated MongoDB process lifecycle

Source: MB009-REMOTE-DB-003 and MB009-REMOTE-CLOSE-001.

Context: The first startup stopped before a PID or log was produced.

Verification: A keyfile check found non-standard Base64 characters.
The first startup diagnostic was unavailable. A subsequent run confirmed
that MongoDB rejected processManagement.fork on macOS. Standard Base64
key material and an externally detached native launch supported readiness.
During shutdown, an extra lsof file-descriptor field caused a fail-closed
stop before signaling. Comparing PID and endpoint fields resolved it.

Reusable lesson: Verify executable, UID, dedicated configuration, and
listener before signaling. Treat a restarted process pin as a new
enrollment and preserve prior manifests for reconciliation.

Limitations: This result applies to the tested MongoDB build and Mac.

Status: Verified, with the first startup cause unconfirmed.

### E-045 - Scoped mobile operations and evidence retention

Source: MB009-REMOTE-INT-002, MB009-REMOTE-DB-004,
MB009-REMOTE-DB-005, and MB009-REMOTE-CLOSE-001.

Context: The Owner operated remotely from an iPhone.

Verification: One-time native approvals scoped central transfer,
live verification, cleanup, and verified shutdown. The evidence
record preserves the reviewed harness and synthetic manifest without
credential material.

Reusable lesson: Separate Owner authorization from native approval.
Deliver copyable evidence and archive approved artifacts before
temporary paths expire.

Limitations: Recovery copies and the original review diff still
depend on temporary retention. No publication was performed.

Status: Verified remote workflow. Further recovery retention is proposed.

Supporting evidence: [MB-009 verification](../testing/05-ACTION-APPROVAL-VERIFICATION.md).
