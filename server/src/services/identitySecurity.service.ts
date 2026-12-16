import { createHash, timingSafeEqual } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import { authorizationPolicy } from "../governance/authorization.policy.js";
import { assertIdentityKey, assertSecurityState, securityDenied } from "../governance/identitySecurity.policy.js";
import { requirePersistentIdentity, writeIdentityFence } from "../governance/identityContext.js";
import { scopeAuthorizationPolicy } from "../governance/scopeAuthorization.policy.js";
import { identitySecurityRepository } from "../repositories/identitySecurity.repository.js";
import { identitySecurityEventRepository } from "../repositories/identitySecurityEvent.repository.js";
import type { AuthorizationContext } from "../types/identity.types.js";
import type { IdentityKey, IdentitySecurityState } from "../types/identitySecurity.types.js";

function snapshotKey(subject: IdentityKey): IdentityKey {
  const key = { actorType: subject?.actorType, actorId: subject?.actorId };
  assertIdentityKey(key);
  return key;
}

async function transact<T>(operation: (session: ClientSession) => Promise<T>) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session), {
      readPreference: "primary", writeConcern: { w: "majority" },
    });
  } finally {
    await session.endSession();
  }
}

function requireGlobalScope(context: AuthorizationContext) {
  if (!scopeAuthorizationPolicy.requireGrants(context).some((grant) => grant.level === "global")) {
    throw securityDenied();
  }
}

async function transition(
  key: IdentityKey,
  operation: "revoke" | "recover",
  performer: string,
  session: ClientSession,
) {
  const state = await identitySecurityRepository.find(key, session);
  assertSecurityState(state, key);
  const previousStatus = operation === "revoke" ? "active" : "revoked";
  if (state.status !== previousStatus || state.generation >= Number.MAX_SAFE_INTEGER ||
      state.fenceVersion >= Number.MAX_SAFE_INTEGER) throw securityDenied();
  const updated = await identitySecurityRepository.update(
    state, session, operation === "revoke" ? "revoked" : "active",
  );
  assertSecurityState(updated, key);
  await appendAudit(updated, state, operation, performer, session);
  return updated;
}

async function appendAudit(
  state: IdentitySecurityState,
  previous: IdentitySecurityState | null,
  operation: "initialize" | "revoke" | "recover",
  performer: string,
  session: ClientSession,
) {
  const eventType = {
    initialize: "identity_initialized",
    revoke: "identity_revoked",
    recover: "identity_recovered",
  } as const;
  await identitySecurityEventRepository.create({
    subjectActorId: state.actorId,
    subjectActorType: state.actorType,
    eventType: eventType[operation],
    performedBy: performer,
    authorityType: operation === "revoke" ? "ordinary" : "exceptional",
    ...(previous ? { previousGeneration: previous.generation, previousStatus: previous.status } : {}),
    newStatus: state.status,
    newGeneration: state.generation,
    occurredAt: state.updatedAt,
  }, session);
}

export const identitySecurityService = {
  async read(subject: IdentityKey, context: AuthorizationContext) {
    authorizationPolicy.assertPermission(context, "identity_security:read");
    requireGlobalScope(context);
    const key = snapshotKey(subject);
    await requirePersistentIdentity(context);
    const state = await identitySecurityRepository.find(key);
    assertSecurityState(state, key);
    return state;
  },

  async revoke(subject: IdentityKey, context: AuthorizationContext) {
    authorizationPolicy.assertPermission(context, "identity_security:revoke");
    requireGlobalScope(context);
    const key = snapshotKey(subject);
    return transact(async (session) => {
      const performer = authorizationPolicy.assertPermission(context, "identity_security:revoke");
      requireGlobalScope(context);
      await writeIdentityFence(context, session);
      return transition(key, "revoke", performer.actorId, session);
    });
  },
};

// The CLI performs the same admission check before connecting. A successful
// preflight grants no authority to the caller: the operation verifies again.
export function assertExceptionalRecoveryCredential(credential: unknown): void {
  const verifier = process.env.CPIS_RECOVERY_KEY_HASH;
  const ownerKey = process.env.CPIS_OWNER_API_KEY;
  const hexKey = /^[a-f0-9]{64}$/;
  if (!verifier || !hexKey.test(verifier) || !ownerKey || !hexKey.test(ownerKey) ||
      typeof credential !== "string" || !hexKey.test(credential)) throw securityDenied();

  const expected = Buffer.from(verifier, "hex");
  const digest = (key: string) => createHash("sha256").update(Buffer.from(key, "hex")).digest();
  const independent = !timingSafeEqual(digest(ownerKey), expected);
  const matches = timingSafeEqual(digest(credential), expected);
  if (!independent || !matches) throw securityDenied();
}

export async function runExceptionalIdentityOperation(
  operation: "initialize" | "recover",
  subject: IdentityKey,
  credential: string,
) {
  if (operation !== "initialize" && operation !== "recover") throw securityDenied();
  assertExceptionalRecoveryCredential(credential);

  const key = snapshotKey(subject);
  const performer = "system:local-recovery-cli";
  if (operation === "initialize") await identitySecurityRepository.assertUniqueIndex();
  return transact(async (session) => {
    if (operation === "recover") return transition(key, operation, performer, session);
    if (await identitySecurityRepository.find(key, session) ||
        await identitySecurityEventRepository.hasHistory(key, session)) throw securityDenied();
    const state = await identitySecurityRepository.create(key, session);
    await appendAudit(state, null, operation, performer, session);
    return state;
  });
}
