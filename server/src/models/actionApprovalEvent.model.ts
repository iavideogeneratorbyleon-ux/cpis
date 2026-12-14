import { Schema, model } from "mongoose";

import { canTransitionActionApproval } from "../governance/actionApprovalTransition.policy.js";
import { isWellFormedPersistentString } from "../governance/persistentData.policy.js";
import { isValidScopeName } from "../governance/scopeRegistry.js";
import type { ActionApprovalStatus } from "../types/actionApproval.types.js";
import type { ActionApprovalEventAction, ActionApprovalEventData } from "../types/actionApprovalEvent.types.js";
import { ACTION_APPROVAL_STATUSES } from "./actionApproval.model.js";

const EVENT_STATUS: Record<ActionApprovalEventAction, ActionApprovalStatus> = {
  action_approval_requested: "pending",
  action_approval_approved: "approved",
  action_approval_rejected: "rejected",
  action_approval_cancelled: "cancelled",
  action_approval_expired: "expired",
  action_approval_consumed: "consumed",
  action_approval_revoked: "revoked",
};

const immutableString = { type: String, required: true, immutable: true };

const actionApprovalEventSchema = new Schema<ActionApprovalEventData>({
  approvalId: {
    type: Schema.Types.ObjectId, ref: "ActionApproval", required: true, immutable: true,
  },
  project: { ...immutableString, validate: isValidScopeName },
  module: { ...immutableString, validate: isValidScopeName },
  action: { ...immutableString, enum: Object.keys(EVENT_STATUS) },
  actorId: { ...immutableString, validate: isWellFormedPersistentString },
  fromStatus: {
    type: String, enum: [...ACTION_APPROVAL_STATUSES, null], default: null, immutable: true,
  },
  toStatus: { ...immutableString, enum: ACTION_APPROVAL_STATUSES },
  actionFingerprint: { ...immutableString, validate: isWellFormedPersistentString },
  occurredAt: { type: Date, required: true, immutable: true },
}, {
  collection: "project_action_approval_events",
  versionKey: false,
});

actionApprovalEventSchema.pre("validate", function () {
  if (EVENT_STATUS[this.action] !== this.toStatus) {
    this.invalidate("toStatus", "Status does not match approval event action");
  }
  const validOrigin = this.action === "action_approval_requested"
    ? this.fromStatus === null
    : this.fromStatus != null && canTransitionActionApproval(this.fromStatus, this.toStatus);
  if (!validOrigin) {
    this.invalidate("fromStatus", "Invalid approval event origin");
  }
});

actionApprovalEventSchema.index({ approvalId: 1, occurredAt: -1 });
actionApprovalEventSchema.index({ project: 1, occurredAt: -1 });

export const ActionApprovalEvent = model<ActionApprovalEventData>(
  "ActionApprovalEvent", actionApprovalEventSchema,
);
