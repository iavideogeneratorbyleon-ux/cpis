# Security and authorization
Local development only. Owner authorization uses a 32-byte random secret encoded as 64 lowercase hex characters. Server configuration: CPIS_OWNER_ID, CPIS_OWNER_API_KEY. Header: x-cpis-owner-key. Middleware validates format, compares using timingSafeEqual and places trusted identity in res.locals.ownerId. Missing/invalid credentials return 401; invalid server configuration returns 503.

Owner may authorize privileged transitions; future AI may propose and read within explicitly scoped tools, never self-approve critical changes. Current read/create routes are not fully authenticated. No production exposure until authentication, authorization, transport security, CORS and rate limits are reviewed.

Keep server/.env untracked; check with git check-ignore and git ls-files. Provide only empty placeholders in .env.example. Use Postman Vault or private local values. Rotate any exposed credential and restart backend after changing environment. Rotation after earlier partial screenshot exposure is not confirmed. Do not give the future agent access to secrets, unrestricted filesystem, shell or database credentials.
