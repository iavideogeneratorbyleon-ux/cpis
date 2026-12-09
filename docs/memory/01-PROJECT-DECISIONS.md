# Project decisions — documentation register
These entries summarize agreed direction in conversation, not MongoDB approval records. Do not automatically import them as approved.

| Reference | Direction | Rationale |
|---|---|---|
| D-001 | Independent CPIS repository | Reduce coupling to Cempai.ai |
| D-002 | MongoDB database cpis with scoped credentials | Persistent memory and separation |
| D-003 | Deterministic core before Gemini | Reduce cost and unnecessary calls |
| D-004 | Separate proposal and owner approval | Prevent unauthorized critical changes |
| D-005 | Local read-only repository access first | Limit risk |
| D-006 | Feature branches; stable main after verification | Preserve verified baseline |

Observed database test: Independent CPIS architecture was initially proposed; current state needs checking. Unauthorized approval test was approved during test 14, not a real architectural decision. Future records should preserve source, rationale, impact, approval and verification separately.

## Governance and security decisions

| Reference | Direction | Rationale |
|---|---|---|
| D-007 | Transactional Governance Audit Trail | Preserve atomicity between decision approval and audit evidence |
| D-008 | Restricted Runtime Identity | Enforce database least privilege at infrastructure level |
| D-009 | Runtime and Administrative Identity Separation | Prevent operational credentials from granting administrative authority |
| D-010 | On-Demand Migration Identity | Avoid unnecessary persistent privileged credentials |
| D-011 | Explicit Collection and Index Management | Prevent automatic administrative operations during runtime startup |
| D-012 | Restricted MongoDB Network Access | Reduce unnecessary network exposure |
| D-013 | Legacy Privileged Identity Retirement | Remove obsolete broad database privileges after dependency verification |

D-007 was implemented and verified under CPIS-CHG-002.

D-008 through D-013 reflect owner-authorized decisions
and actions under CPIS-CHG-003.

D-008 and D-013 refine the original scoped credential
strategy recorded in D-002.

D-010 is an approved architectural strategy.
Its migration execution mechanism is not yet implemented.

D-011 is implemented through explicit runtime connection
configuration and restricted database permissions.

D-012 was implemented through Atlas network access
restrictions.

These entries remain documentation records.
They must not be automatically imported into MongoDB
as approved decision records.
