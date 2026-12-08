# Project experiences — initial register
## E-001 — TS2339 missing approveDecision
Observed: controller compilation failed because method was not recognized. User reported service file had not been saved. Resolution: save file; resume compilation. Lesson: check saved files and exact method names before changing contracts. No code correction required according to user report.

## E-002 — Empty testDecisionId
Observed: Postman variable existed without value. Recommended recovery: query existing cpis-test decision and copy its ID instead of creating a duplicate. Exact recovery action not independently confirmed; subsequent approval succeeded. Lesson: inspect environment and existing records first.

## E-003 — OWNER_UNAUTHORIZED during test 14
Observed: 401 and 0/6 tests. User restarted server; next response passed 6/6 and showed approved status and project-owner. Likely cause: stale environment variables; exact cause not proven. Lesson: restart after environment changes before editing middleware.

## Future persistence
Store context, symptom, diagnosis confidence, resolution, verification evidence and reusable lesson. Collection project_experiences is planned; this file is not evidence of its implementation.
