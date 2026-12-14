import type { Types } from "mongoose";
import type { ActionApprovalStatus } from "./actionApproval.types.js";

export type ActionApprovalEventAction =
  | "action_approval_requested"
  | "action_approval_approved"
  | "action_approval_rejected"
  | "action_approval_cancelled"
  | "action_approval_expired"
  | "action_approval_consumed"
  | "action_approval_revoked";

export interface ActionApprovalEventData {
  approvalId: Types.ObjectId;
  project: string;
  module: string;
  action: ActionApprovalEventAction;
  actorId: string;
  fromStatus: ActionApprovalStatus | null;
  toStatus: ActionApprovalStatus;
  actionFingerprint: string;
  occurredAt: Date;
}

export type CreateActionApprovalEventData = ActionApprovalEventData;
