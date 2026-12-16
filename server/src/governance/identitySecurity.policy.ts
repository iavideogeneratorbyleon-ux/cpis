import { isWellFormedPersistentString } from "./persistentData.policy.js";
import { ACTOR_TYPES } from "../types/identity.types.js";
import { isSecurityCounter, type IdentityKey, type IdentitySecurityState } from "../types/identitySecurity.types.js";
import { AppError } from "../utils/appError.js";

export function assertIdentityKey(key: IdentityKey): void {
  if (!key || !ACTOR_TYPES.includes(key.actorType) ||
      !isWellFormedPersistentString(key.actorId) || !key.actorId ||
      key.actorId !== key.actorId.trim()) {
    throw new AppError("Invalid identity key", 400, "INVALID_IDENTITY_KEY");
  }
}

export function securityDenied(): AppError {
  return new AppError("Identity security state denied authorization", 403, "IDENTITY_SECURITY_DENIED");
}

export function assertSecurityState(
  state: IdentitySecurityState | null,
  key: IdentityKey,
): asserts state is IdentitySecurityState {
  if (!state || state.actorType !== key.actorType || state.actorId !== key.actorId ||
      (state.status !== "active" && state.status !== "revoked") ||
      !isSecurityCounter(state.generation) || !isSecurityCounter(state.fenceVersion, 0) ||
      ![state.createdAt, state.updatedAt].every((date) =>
        date instanceof Date && Number.isFinite(date.getTime()))) throw securityDenied();
}
