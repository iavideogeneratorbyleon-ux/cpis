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

Audit trail is the next design task; decision mutation and audit event must be consistent. Evaluate transaction support before selecting implementation.
