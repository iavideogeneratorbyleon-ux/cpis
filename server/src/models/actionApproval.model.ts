import { Schema, model } from "mongoose";

import { isWellFormedPersistentString } from "../governance/persistentData.policy.js";
import { isValidScopeName } from "../governance/scopeRegistry.js";
import type { ActionApprovalData } from "../types/actionApproval.types.js";
import { ACTOR_TYPES } from "../types/identity.types.js";
import { IMPACT_LEVELS } from "../types/projectDecision.types.js";

export const ACTION_APPROVAL_STATUSES = [
  "pending", "approved", "rejected", "cancelled", "expired", "consumed", "revoked",
] as const;

const immutableString = { type: String, required: true, immutable: true };
const actor = { type: String, validate: isWellFormedPersistentString };

const actionApprovalSchema = new Schema<ActionApprovalData>({
  project: { ...immutableString, validate: isValidScopeName },
  module: { ...immutableString, validate: isValidScopeName },
  action: { ...immutableString, validate: isWellFormedPersistentString },
  actionFingerprint: immutableString,
  impact: { ...immutableString, enum: IMPACT_LEVELS },
  reason: { ...immutableString, validate: isWellFormedPersistentString },
  requestedBy: { ...immutableString, validate: isWellFormedPersistentString },
  requestedByType: { ...immutableString, enum: ACTOR_TYPES },
  status: { type: String, required: true, enum: ACTION_APPROVAL_STATUSES, default: "pending" },
  expiresAt: { type: Date, required: true, immutable: true },
  approvedBy: actor,
  rejectedBy: actor,
  cancelledBy: actor,
  consumedBy: actor,
  revokedBy: actor,
  approvedAt: Date,
  rejectedAt: Date,
  cancelledAt: Date,
  consumedAt: Date,
  revokedAt: Date,
}, {
  collection: "project_action_approvals",
  minimize: false,
  timestamps: true,
  versionKey: false,
});

// Register the Mixed path without expanding the recursive JSON schema type.
actionApprovalSchema.path("parameters", {
  type: Schema.Types.Mixed,
  required: true,
  immutable: true,
});

export const ActionApproval = model<ActionApprovalData>("ActionApproval", actionApprovalSchema);
