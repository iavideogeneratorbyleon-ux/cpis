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
