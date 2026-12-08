# System architecture
## Current baseline
Client: React, TypeScript, Vite; Tailwind integration intended, verify actual configuration. Server: Node.js, Express, TypeScript, Mongoose, dotenv, cors. MongoDB Atlas database `cpis`.

```text
Postman / future dashboard
  -> Express routes
  -> authorization middleware (privileged routes)
  -> controller -> service -> governance policy
  -> repository -> Mongoose -> MongoDB
```

Source folders: config, controllers, governance, middleware, models, repositories, routes, services, types, utils. Relative imports use `.js` specifiers under NodeNext. Build with `npm run build`.

## Future boundaries
Local repository bridge: read-only initially, explicit root allowlist, exclude secrets and generated files, no arbitrary shell execution. AI adapter: bounded tools, sanitized context, no owner credentials, no direct database writes. Verification and cost controls precede paid autonomous calls. Dashboard is not yet a verified functional management interface.

## Implemented transactional governance (CPIS-CHG-002)
Decision approval uses a Mongoose session and `withTransaction()`. The service reads the decision, validates the transition, conditionally updates the proposed decision, and creates a `decision_approved` event using the same session. The session is ended in `finally`. The repository requires an active transaction for approval. Existing HTTP routes, controllers, models and dependencies are unchanged.

The approval timestamp is reused for the event timestamp. Controlled rollback, concurrent approval, authorization rejection, repeated approval and restart persistence were verified. This is not a general-purpose governance engine or production security certification. Unknown commit outcomes require reconciliation. See [verification evidence](../testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md).
