# Security and authorization
Local development only. Owner authorization uses a 32-byte random secret encoded as 64 lowercase hex characters. Server configuration: CPIS_OWNER_ID, CPIS_OWNER_API_KEY. Header: x-cpis-owner-key. Middleware validates format, compares using timingSafeEqual and places trusted identity in res.locals.ownerId. Missing/invalid credentials return 401; invalid server configuration returns 503.

Owner may authorize privileged transitions; future AI may propose and read within explicitly scoped tools, never self-approve critical changes. Current read/create routes are not fully authenticated. No production exposure until authentication, authorization, transport security, CORS and rate limits are reviewed.

Keep server/.env untracked; check with git check-ignore and git ls-files. Provide only empty placeholders in .env.example. Use Postman Vault or private local values. Rotate any exposed credential and restart backend after changing environment. Rotation after earlier partial screenshot exposure is not confirmed. Do not give the future agent access to secrets, unrestricted filesystem, shell or database credentials.

## Security baseline update — CPIS-CHG-003

Date: 2026-12-08
Work package: MB-006

This section supersedes conflicting operational security
statements in earlier sections of this document.

### Environment protection

- The runtime .env file is excluded from Git.
- Local file permissions are restricted to mode 600.
- .env.example remains a tracked configuration template.
- Credentials must not be printed, committed or included
  in agent memory, audit metadata or LLM context.

### Owner authentication

The owner credential remains separate from database
authentication.

The configured owner key was verified to contain 64
lowercase hexadecimal characters.

The Project Owner confirmed credential rotation following
the earlier exposure concern.

Independent invalidation testing of the previous owner
credential was not performed.

Postman Vault is used for authorized owner requests.

### Database authentication

The permanent runtime identity is cpis_runtime.

The identity uses cpis_runtime_role with collection-level
permissions:

- project_decisions: find, insert, update.
- project_governance_events: find, insert.

No broad inherited database roles are authorized.

The previous cpis_user identity was retired following
dependency review, owner authorization and functional
verification.

### Network security

The unrestricted Atlas network access entry 0.0.0.0/0
was removed with explicit owner authorization.

Two specific /32 entries remained active at verification.

Fresh database connections for CPIS and Cempai.ai were
successfully verified after the network restriction.

Cempai.ai application-level regression testing was not
performed.

Network access restrictions do not replace authentication.

Changes to public IP addresses may require an authorized
network access update.

### Administrative separation

The approved strategy is On-Demand Migration Identity.

Administrative database credentials must remain separate
from runtime credentials.

Agents must not receive administrative database access.

Temporary migration identities require explicit human
authorization, minimum necessary privileges, verification
and subsequent retirement.

### Governance audit protection

The runtime identity cannot update or remove governance
events.

Unauthorized update, removal and out-of-scope access
attempts were rejected during security verification.

Administrative privileges were inspected without executing
destructive collection or index operations.

The audit trail is append-only relative to runtime
permissions, not universally immutable.

### Remaining security boundaries

The current implementation remains a local development
system, not a production-certified security architecture.

Granular identity permissions, project scope enforcement,
persistent action approvals and revocation controls remain
planned under MB-007 through MB-010.

Existing owner authentication must not be interpreted as
complete authentication and authorization for every route.

The current security verification does not replace future
transport security, rate limiting, deployment hardening,
credential lifecycle and application authorization reviews.

### Evidence

See docs/testing/02-SECURITY-VERIFICATION.md.
