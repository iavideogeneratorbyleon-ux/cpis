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
