import type { Types } from "mongoose";
import type { ActorType } from "./identity.types.js";
import type { ImpactLevel } from "./projectDecision.types.js";

export type ActionApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "expired"
  | "consumed"
  | "revoked";

export type ActionApprovalJsonValue =
  | null
  | boolean
  | number
  | string
  | readonly ActionApprovalJsonValue[]
  | ActionApprovalParameters;

export interface ActionApprovalParameters {
  readonly [key: string]: ActionApprovalJsonValue;
}

export interface CreateActionApprovalData {
  project: string;
  module: string;
  action: string;
  parameters: ActionApprovalParameters;
  actionFingerprint: string;
  impact: ImpactLevel;
  reason: string;
  requestedBy: string;
  requestedByType: ActorType;
  expiresAt: Date;
}

export interface ActionApprovalData extends CreateActionApprovalData {
  _id: Types.ObjectId;
  status: ActionApprovalStatus;
  approvedBy?: string;
  rejectedBy?: string;
  cancelledBy?: string;
  consumedBy?: string;
  revokedBy?: string;
  approvedAt?: Date;
  rejectedAt?: Date;
  cancelledAt?: Date;
  consumedAt?: Date;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface RequestActionApprovalInput {
  project: string;
  module: string;
  action: string;
  parameters: Record<string, unknown>;
  impact: ImpactLevel;
  reason: string;
  expiresInSeconds?: number;
}

export interface ConsumeActionApprovalInput {
  project: string;
  module: string;
  action: string;
  parameters: Record<string, unknown>;
}
