# CPIS action plan
1. Independent repository and local client/server — initial implementation complete.
2. MongoDB integration and persistent decisions — initial implementation observed.
3. Governance: approval, audit trail, rejection/deprecation, verification — in progress. Finish approval tests first.
4. Expand memory: experiences, knowledge, incidents, changes and metadata. Define schemas with owner approval and build retrieval APIs.
5. Dashboard: inspect decisions, approvals, history and usage; do not embed owner secrets in client bundles.
6. Local Cempai.ai repository bridge: explicit read-only scope, indexing, secret exclusions, targeted retrieval and source references. No automatic writes initially.
7. Verification and cost controls: local checks, bounded context, caching, per-task/day/month budgets, maximum calls/retries, usage ledger, kill switch. Define and approve actual limits before paid calls.
8. Gemini adapter: start with manual bounded requests, measure tokens and actual provider charges, compare against deterministic baseline. No autonomous loop initially.
9. Controlled agent: scoped tools, proposal/approval separation, audit, regression checks, explicit authorization for critical actions.

Sequence is a working roadmap; exact schemas, budgets and provider models remain unapproved. Keep CPIS development proportional to its benefit for Cempai.ai. Gemini calls so far: zero according to session record; Atlas and other infrastructure costs not measured.
