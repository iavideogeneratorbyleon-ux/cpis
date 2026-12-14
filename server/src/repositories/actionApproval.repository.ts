import { Types } from "mongoose";
import type { ClientSession } from "mongoose";

import { canTransitionActionApproval } from "../governance/actionApprovalTransition.policy.js";
import { createActionFingerprint } from "../governance/actionFingerprint.policy.js";
import { isWellFormedPersistentString } from "../governance/persistentData.policy.js";
import { ActionApproval } from "../models/actionApproval.model.js";
import type { ActionApprovalData, CreateActionApprovalData } from "../types/actionApproval.types.js";
import { ACTOR_TYPES } from "../types/identity.types.js";
import type { ActorType } from "../types/identity.types.js";
import type { ScopeGrants } from "../types/scope.types.js";
import { buildScopeQuery } from "./projectDecisionScope.query.js";

export type ActionApprovalTransitionInput = {
  id: Types.ObjectId;
  grants: ScopeGrants;
  expectedRequestedBy: string;
  expectedRequestedByType: ActorType;
  expectedActionFingerprint: string;
} & (
  | { fromStatus: "pending"; toStatus: "approved" | "rejected" | "cancelled"; actorId: string }
  | { fromStatus: "approved"; toStatus: "consumed" | "revoked"; actorId: string }
  | { fromStatus: "pending" | "approved"; toStatus: "expired" }
);

export interface ActionApprovalRepository {
  create(data: CreateActionApprovalData, session: ClientSession): Promise<ActionApprovalData>;
  findById(id: Types.ObjectId, grants: ScopeGrants, session?: ClientSession): Promise<ActionApprovalData | null>;
  transition(input: ActionApprovalTransitionInput, session: ClientSession): Promise<ActionApprovalData | null>;
}

const LIFECYCLE_FIELDS = {
  approved: ["approvedBy", "approvedAt"],
  rejected: ["rejectedBy", "rejectedAt"],
  cancelled: ["cancelledBy", "cancelledAt"],
  consumed: ["consumedBy", "consumedAt"],
  revoked: ["revokedBy", "revokedAt"],
} as const;

export const actionApprovalRepository: ActionApprovalRepository = {
  async create(data, session) {
    if (!session.inTransaction()) {
      throw new Error("Action approval creation requires an active transaction");
    }
    const record: CreateActionApprovalData = {
      project: data.project,
      module: data.module,
      action: data.action,
      parameters: data.parameters,
      actionFingerprint: data.actionFingerprint,
      impact: data.impact,
      reason: data.reason,
      requestedBy: data.requestedBy,
      requestedByType: data.requestedByType,
      expiresAt: new Date(Date.prototype.getTime.call(data.expiresAt)),
    };
    if (createActionFingerprint(record) !== record.actionFingerprint) {
      throw new TypeError("Action approval fingerprint does not match the persisted values");
    }
    record.parameters = structuredClone(record.parameters);
    const approval = new ActionApproval({ ...record, status: "pending" });
    await approval.save({ session });
    return approval.toObject();
  },

  async findById(id, grants, session) {
    const scopeQuery = buildScopeQuery(grants);
    if (!(id instanceof Types.ObjectId)) {
      throw new TypeError("Invalid action approval identifier");
    }
    const query = ActionApproval.findOne({ $and: [{ _id: id }, scopeQuery] })
      .collation({ locale: "simple" });
    if (session) query.session(session);
    return query.lean().exec();
  },

  async transition(input, session) {
    if (!session.inTransaction()) {
      throw new Error("Action approval transition requires an active transaction");
    }

    const scopeQuery = buildScopeQuery(input.grants);
    const {
      id, fromStatus, toStatus, expectedRequestedBy, expectedRequestedByType,
      expectedActionFingerprint,
    } = input;
    if (!canTransitionActionApproval(fromStatus, toStatus)) return null;
    if (!(id instanceof Types.ObjectId) ||
        !isWellFormedPersistentString(expectedRequestedBy) || expectedRequestedBy.length === 0 ||
        !ACTOR_TYPES.includes(expectedRequestedByType) ||
        typeof expectedActionFingerprint !== "string" ||
        !/^v1:[0-9a-f]{64}$/.test(expectedActionFingerprint)) {
      throw new TypeError("Invalid action approval transition predicates");
    }

    const set: Record<string, string> = { status: toStatus };
    const currentDate: Record<string, true> = { updatedAt: true };
    if (input.toStatus !== "expired") {
      if (!isWellFormedPersistentString(input.actorId) || input.actorId.length === 0) {
        throw new TypeError("Invalid action approval transition actor");
      }
      if (input.toStatus === "consumed" && input.actorId !== expectedRequestedBy) {
        throw new TypeError("Invalid action approval transition actor");
      }
      const [by, at] = LIFECYCLE_FIELDS[input.toStatus];
      set[by] = input.actorId;
      currentDate[at] = true;
    }

    const predicates: Record<string, unknown>[] = [
      {
        _id: id,
        status: fromStatus,
        requestedBy: expectedRequestedBy,
        requestedByType: expectedRequestedByType,
        actionFingerprint: expectedActionFingerprint,
      },
      scopeQuery,
      {
        $expr: {
          $and: [
            { $eq: [{ $type: "$expiresAt" }, "date"] },
            toStatus === "expired"
              ? { $lte: ["$expiresAt", "$$NOW"] }
              : { $gt: ["$expiresAt", "$$NOW"] },
          ],
        },
      },
    ];

    return ActionApproval.findOneAndUpdate(
      { $and: predicates },
      { $set: set, $currentDate: currentDate },
      { session, new: true, runValidators: true, timestamps: false },
    ).collation({ locale: "simple" }).lean().exec();
  },
};
