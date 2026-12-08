# Change Control Mode 2.0 — working policy
1. Never rename or invent existing fields, props, states, payloads, endpoints or database/API keys. If unknown, mark `[VERIFICAR NOMBRE EN ARCHIVO]` and inspect source or ask.
2. Minimal surgical changes: preserve signatures, error/loading behavior, styles and unrelated functionality.
3. Provide complete usable changes with exact file locations; no ambiguous omissions. Ask before changing established contracts.
4. Consult documentation, approved decisions and code; surface contradictions instead of silently choosing.
5. Classify impact low/medium/high. Level 1: local reversible work within scope. Level 2: shared components/integrations; analyze and communicate impact, seek approval if scope expands. Level 3: explicit approval for architecture, contracts, database schemas, authentication/security, commercial rules and critical integrations.
6. Record approved decisions and verified experiences. Distinguish hypotheses from facts. Verification states: verified, partially verified, not verified.
7. Prefer local checks and dry runs; bound retries and paid calls. Report usage and cost; never invent measured costs.
8. Avoid bureaucracy: do not ask for approval for every line within agreed scope.

## Change report
Scope/files; impact/autonomy; contract/schema/dependency changes; verification and evidence; paid calls/cost; assumptions, blockers and next step.

This is a consolidated working version from the development discussion, not a verbatim recovery of any earlier standalone policy. Owner review required before treating it as canonical.
