
import type { ClientSession } from "mongoose";
import { identitySecurityRepository } from "../repositories/identitySecurity.repository.js";
import { assertIdentityKey, assertSecurityState, securityDenied } from "./identitySecurity.policy.js";
import { timingSafeEqual } from "node:crypto";

import { AppError } from "../utils/appError.js";

import type {
  ActorIdentity,
  AuthorizationContext,
} from "../types/identity.types.js";

import type {
  ScopeGrants,
} from "../types/scope.types.js";

const trustedContexts = new WeakMap<
  AuthorizationContext,
  ActorIdentity
>();

const trustedScopeAssignments = new WeakMap<
  AuthorizationContext,
  ScopeGrants
>();

const issuedGenerations = new WeakMap<AuthorizationContext, number>();

const OWNER_SCOPE_GRANTS: ScopeGrants =
  Object.freeze([
    Object.freeze({
      level: "global" as const,
    }),
  ]);

export async function authenticateOwner(
  providedKey: unknown
): Promise<AuthorizationContext> {
  const expectedKey =
    process.env.CPIS_OWNER_API_KEY;

  const ownerId =
    process.env.CPIS_OWNER_ID?.trim();

  if (
    !expectedKey ||
    !/^[a-f0-9]{64}$/.test(expectedKey) ||
    !ownerId
  ) {
    throw new AppError(
      "Owner authorization is not configured",
      503,
      "OWNER_AUTH_NOT_CONFIGURED"
    );
  }

  if (
    typeof providedKey !== "string" ||
    !/^[a-f0-9]{64}$/.test(providedKey)
  ) {
    throw new AppError(
      "Owner authorization required",
      401,
      "OWNER_UNAUTHORIZED"
    );
  }

  const expectedBuffer = Buffer.from(
    expectedKey,
    "hex"
  );

  const providedBuffer = Buffer.from(
    providedKey,
    "hex"
  );

  if (
    !timingSafeEqual(
      expectedBuffer,
      providedBuffer
    )
  ) {
    throw new AppError(
      "Owner authorization required",
      401,
      "OWNER_UNAUTHORIZED"
    );
  }

  const identity: ActorIdentity =
    Object.freeze({
      actorId: ownerId,
      actorType: "human",
      roles: Object.freeze([
        "project_owner",
      ] as const),
      status: "active",
    });

  const key = { actorId: identity.actorId, actorType: identity.actorType };
  assertIdentityKey(key);
  const state = await identitySecurityRepository.find(key);
  assertSecurityState(state, key);
  if (state.status !== "active" || state.generation >= Number.MAX_SAFE_INTEGER ||
      state.fenceVersion >= Number.MAX_SAFE_INTEGER) throw securityDenied();

  const context = Object.freeze(
    Object.create(null)
  ) as AuthorizationContext;

  trustedContexts.set(
    context,
    identity
  );

  trustedScopeAssignments.set(
    context,
    OWNER_SCOPE_GRANTS
  );

  issuedGenerations.set(context, state.generation);
  return context;
}

export function resolveTrustedIdentity(
  context: unknown
): ActorIdentity | undefined {
  if (
    typeof context !== "object" ||
    context === null
  ) {
    return undefined;
  }

  return trustedContexts.get(
    context as AuthorizationContext
  );
}

export function resolveTrustedScopeGrants(
  context: unknown
): ScopeGrants | undefined {
  if (
    typeof context !== "object" ||
    context === null
  ) {
    return undefined;
  }

  const identity =
    resolveTrustedIdentity(context);

  if (
    !identity ||
    identity.status !== "active"
  ) {
    return undefined;
  }

  return trustedScopeAssignments.get(
    context as AuthorizationContext
  );
}

export function invalidateAuthorizationContext(
  context: AuthorizationContext
): void {
  issuedGenerations.delete(context);
  trustedContexts.delete(context);

  trustedScopeAssignments.delete(context);
}

export async function requirePersistentIdentity(context: AuthorizationContext, session?: ClientSession) {
  const identity = resolveTrustedIdentity(context);
  const generation = issuedGenerations.get(context);
  if (!identity || generation === undefined) throw securityDenied();
  const key = { actorType: identity.actorType, actorId: identity.actorId };
  const state = await identitySecurityRepository.find(key, session);
  assertSecurityState(state, key);
  if (issuedGenerations.get(context) !== generation || state.status !== "active" ||
      state.generation !== generation || state.generation >= Number.MAX_SAFE_INTEGER ||
      state.fenceVersion >= Number.MAX_SAFE_INTEGER) throw securityDenied();
  return state;
}

export async function writeIdentityFence(context: AuthorizationContext, session: ClientSession) {
  const state = await requirePersistentIdentity(context, session);
  const updated = await identitySecurityRepository.update(state, session);
  if (!updated || issuedGenerations.get(context) !== state.generation) throw securityDenied();
}
