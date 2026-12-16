import { requirePersistentIdentity, writeIdentityFence } from "../governance/identityContext.js";
import mongoose, { Types } from "mongoose";
import type { ClientSession } from "mongoose";
import { types } from "node:util";

import {
  assertActionApprovalPermission,
  assertActionApprovalResourceAuthorization,
  type ActionApprovalOperation,
} from "../governance/actionApprovalAuthorization.policy.js";
import { canTransitionActionApproval } from "../governance/actionApprovalTransition.policy.js";
import { createActionFingerprint, type ActionFingerprintInput } from "../governance/actionFingerprint.policy.js";
import { isRegisteredAction } from "../governance/actionRegistry.js";
import { isWellFormedPersistentString } from "../governance/persistentData.policy.js";
import { scopeAuthorizationPolicy } from "../governance/scopeAuthorization.policy.js";
import { isValidScopeName } from "../governance/scopeRegistry.js";
import { actionApprovalRepository } from "../repositories/actionApproval.repository.js";
import { actionApprovalEventRepository } from "../repositories/actionApprovalEvent.repository.js";
import type {
  ActionApprovalData,
  ActionApprovalParameters,
  ActionApprovalStatus,
  ConsumeActionApprovalInput,
  CreateActionApprovalData,
  RequestActionApprovalInput,
} from "../types/actionApproval.types.js";
import type { ActionApprovalEventAction } from "../types/actionApprovalEvent.types.js";
import type { AuthorizationContext } from "../types/identity.types.js";
import { IMPACT_LEVELS, type ImpactLevel } from "../types/projectDecision.types.js";
import type { ScopeGrants } from "../types/scope.types.js";
import { AppError } from "../utils/appError.js";

const ACTION_FIELDS = ["project", "module", "action", "parameters"];
const REQUEST_FIELDS = [...ACTION_FIELDS, "impact", "reason", "expiresInSeconds"];
const DEFAULT_EXPIRATION_SECONDS = 900;
const MIN_EXPIRATION_SECONDS = 60;
const MAX_EXPIRATION_SECONDS = 86400;
const MAX_REASON_LENGTH = 2000;

const TRANSITIONS = {
  approve: { fromStatus: "pending", toStatus: "approved", timestamp: "approvedAt" },
  reject: { fromStatus: "pending", toStatus: "rejected", timestamp: "rejectedAt" },
  cancel: { fromStatus: "pending", toStatus: "cancelled", timestamp: "cancelledAt" },
  consume: { fromStatus: "approved", toStatus: "consumed", timestamp: "consumedAt" },
  revoke: { fromStatus: "approved", toStatus: "revoked", timestamp: "revokedAt" },
} as const;

type ApprovalId = string | Types.ObjectId;
type Mutation =
  | { operation: "approve" | "reject" | "cancel" | "revoke" }
  | { operation: "consume"; input: ConsumeActionApprovalInput };

function invalidInput(message: string): never {
  throw new AppError(message, 400, "VALIDATION_ERROR");
}

function conflict(message: string): AppError {
  return new AppError(message, 409, "ACTION_APPROVAL_STATE_CONFLICT");
}

function readInput(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (input === null || typeof input !== "object" || types.isProxy(input)) {
    return invalidInput("Action approval input must be a plain object");
  }
  const prototype: unknown = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    return invalidInput("Action approval input must be a plain object");
  }

  const fields: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (typeof key !== "string" || !allowed.includes(key) ||
        !descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      return invalidInput("Invalid action approval input field");
    }
    fields[key] = descriptor.value;
  }
  return fields;
}

function readAction(fields: Record<string, unknown>) {
  const { project, module, action, parameters } = fields;
  if (!isValidScopeName(project) || !isValidScopeName(module) ||
      !isWellFormedPersistentString(action) || action.trim().length === 0 ||
      !Object.hasOwn(fields, "parameters")) {
    return invalidInput("Invalid action approval scope, action or parameters");
  }
  return { project, module, action, parameters };
}

function clientFingerprint(input: ActionFingerprintInput): string {
  try {
    return createActionFingerprint(input);
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
    return invalidInput("Invalid action approval parameters");
  }
}

// Read only the own JSON data properties checked by the fingerprint policy.
function copyValidatedJson(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return Object.values(value).map(copyValidatedJson);
  return Object.fromEntries(
    Object.entries(value).map(([key, member]) => [key, copyValidatedJson(member)]),
  );
}

type ConsumptionCapture =
  | { payload: ReturnType<typeof readAction> }
  | { error: unknown };

function captureConsumption(input: ConsumeActionApprovalInput): ConsumptionCapture {
  try {
    const payload = readAction(readInput(input, ACTION_FIELDS));
    // Fixed valid fields exercise the canonical JSON validator before cloning.
    // Only the later fingerprint using stored fields can authorize consumption.
    clientFingerprint({
      ...payload,
      impact: "low",
      requestedBy: "snapshot",
      requestedByType: "human",
      expiresAt: new Date(0),
    });
    return { payload: { ...payload, parameters: copyValidatedJson(payload.parameters) } };
  } catch (error) {
    // Preserve resource authorization precedence, including for unexpected failures.
    return { error };
  }
}

function verifyConsumption(approval: ActionApprovalData, capture: ConsumptionCapture): void {
  if ("error" in capture) throw capture.error;
  const supplied = capture.payload;
  let persisted: string;
  try {
    persisted = createActionFingerprint(approval);
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
    throw conflict("Stored action approval integrity check failed");
  }

  const candidate = clientFingerprint({ ...approval, ...supplied });
  if (!isRegisteredAction(approval.action) || persisted !== approval.actionFingerprint ||
      candidate !== approval.actionFingerprint || supplied.project !== approval.project ||
      supplied.module !== approval.module || supplied.action !== approval.action) {
    throw conflict("Action approval does not match the supplied action");
  }
}

function authorize(context: AuthorizationContext, operation: ActionApprovalOperation) {
  const identity = assertActionApprovalPermission(context, operation);
  const grants = scopeAuthorizationPolicy.requireGrants(context);
  return { identity, grants };
}

function objectId(id: ApprovalId): Types.ObjectId {
  if (id instanceof Types.ObjectId) return id;
  if (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id)) return new Types.ObjectId(id);
  throw new AppError("Invalid action approval ID", 400, "INVALID_ID");
}

async function findApproval(id: Types.ObjectId, grants: ScopeGrants, session?: ClientSession) {
  const approval = await actionApprovalRepository.findById(id, grants, session);
  if (!approval) {
    throw new AppError("Action approval not found", 404, "ACTION_APPROVAL_NOT_FOUND");
  }
  return approval;
}

async function transact<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session), {
      readPreference: "primary", writeConcern: { w: "majority" },
    });
  } finally {
    await session.endSession();
  }
}

async function appendEvent(
  approval: ActionApprovalData,
  action: ActionApprovalEventAction,
  fromStatus: ActionApprovalStatus | null,
  actorId: string,
  occurredAt: Date | undefined,
  session: ClientSession,
): Promise<void> {
  if (!(occurredAt instanceof Date) || !Number.isFinite(occurredAt.getTime())) {
    throw new Error("Action approval event is missing a valid timestamp");
  }
  await actionApprovalEventRepository.create({
    approvalId: approval._id,
    project: approval.project,
    module: approval.module,
    action,
    actorId,
    fromStatus,
    toStatus: approval.status,
    actionFingerprint: approval.actionFingerprint,
    occurredAt,
  }, session);
}

async function mutate(id: ApprovalId, mutation: Mutation, context: AuthorizationContext): Promise<ActionApprovalData> {
  const { operation } = mutation;
  authorize(context, operation);
  const approvalId = objectId(id);
  const consumption = mutation.operation === "consume"
    ? captureConsumption(mutation.input)
    : undefined;
  const { timestamp, ...transition } = TRANSITIONS[operation];

  const result = await transact(async (session) => {
    const { grants } = authorize(context, operation);
    await writeIdentityFence(context, session);
    const approval = await findApproval(approvalId, grants, session);
    const { actorId } = assertActionApprovalResourceAuthorization(context, operation, approval);
    if (consumption) verifyConsumption(approval, consumption);

    const predicates = {
      id: approvalId,
      grants,
      expectedRequestedBy: approval.requestedBy,
      expectedRequestedByType: approval.requestedByType,
      expectedActionFingerprint: approval.actionFingerprint,
    };
    if (canTransitionActionApproval(approval.status, transition.toStatus)) {
      const updated = await actionApprovalRepository.transition({
        ...predicates, ...transition, actorId,
      }, session);
      if (updated) {
        await appendEvent(updated, `action_approval_${transition.toStatus}`, approval.status, actorId, updated[timestamp], session);
        return { expired: false as const, approval: updated };
      }
    }

    if (approval.status === "pending" || approval.status === "approved") {
      const expired = await actionApprovalRepository.transition({
        ...predicates, fromStatus: approval.status, toStatus: "expired",
      }, session);
      if (expired) {
        await appendEvent(expired, "action_approval_expired", approval.status, actorId, expired.updatedAt, session);
        return { expired: true as const, approval: expired };
      }
    }

    throw conflict("Action approval cannot make the requested transition");
  });

  // Surface the conflict after committing the expiration and its audit event.
  if (result.expired) throw conflict("Action approval has expired");
  return result.approval;
}

export const actionApprovalService = {
  async request(input: RequestActionApprovalInput, context: AuthorizationContext): Promise<ActionApprovalData> {
    const { identity } = authorize(context, "request");
    const fields = readInput(input, REQUEST_FIELDS);
    const action = readAction(fields);
    scopeAuthorizationPolicy.assertScope(context, action);
    if (!isRegisteredAction(action.action)) return invalidInput("Action is not registered");

    const { impact, reason } = fields;
    if (!IMPACT_LEVELS.some((level) => level === impact)) return invalidInput("Invalid impact level");
    if (!isWellFormedPersistentString(reason) || reason.trim().length === 0 ||
        [...reason].length > MAX_REASON_LENGTH) {
      return invalidInput("Invalid action approval reason");
    }
    const duration = Object.hasOwn(fields, "expiresInSeconds")
      ? fields.expiresInSeconds
      : DEFAULT_EXPIRATION_SECONDS;
    if (typeof duration !== "number" || !Number.isInteger(duration) ||
        duration < MIN_EXPIRATION_SECONDS || duration > MAX_EXPIRATION_SECONDS) {
      return invalidInput("Invalid action approval expiration duration");
    }

    const fingerprintInput = {
      ...action,
      impact: impact as ImpactLevel,
      requestedBy: identity.actorId,
      requestedByType: identity.actorType,
      expiresAt: new Date(Date.now() + duration * 1000),
    };
    const actionFingerprint = clientFingerprint(fingerprintInput);
    // Fingerprinting validates the entire JSON representation before this snapshot is made.
    const data: CreateActionApprovalData = {
      ...fingerprintInput,
      parameters: structuredClone(action.parameters) as ActionApprovalParameters,
      reason,
      actionFingerprint,
    };

    return transact(async (session) => {
      const current = authorize(context, "request").identity;
      scopeAuthorizationPolicy.assertScope(context, data);
      if (current.actorId !== data.requestedBy || current.actorType !== data.requestedByType) {
        throw new AppError("Permission denied", 403, "PERMISSION_DENIED");
      }
      await writeIdentityFence(context, session);
      const approval = await actionApprovalRepository.create(data, session);
      await appendEvent(approval, "action_approval_requested", null, current.actorId, approval.createdAt, session);
      return approval;
    });
  },

  async getById(id: ApprovalId, context: AuthorizationContext): Promise<ActionApprovalData> {
    const { grants } = authorize(context, "read");
    await requirePersistentIdentity(context);
    const approval = await findApproval(objectId(id), grants);
    assertActionApprovalResourceAuthorization(context, "read", approval);
    return approval;
  },

  approve(id: ApprovalId, context: AuthorizationContext): Promise<ActionApprovalData> {
    return mutate(id, { operation: "approve" }, context);
  },

  reject(id: ApprovalId, context: AuthorizationContext): Promise<ActionApprovalData> {
    return mutate(id, { operation: "reject" }, context);
  },

  cancel(id: ApprovalId, context: AuthorizationContext): Promise<ActionApprovalData> {
    return mutate(id, { operation: "cancel" }, context);
  },

  revoke(id: ApprovalId, context: AuthorizationContext): Promise<ActionApprovalData> {
    return mutate(id, { operation: "revoke" }, context);
  },

  consume(id: ApprovalId, input: ConsumeActionApprovalInput, context: AuthorizationContext): Promise<ActionApprovalData> {
    return mutate(id, { operation: "consume", input }, context);
  },
};
