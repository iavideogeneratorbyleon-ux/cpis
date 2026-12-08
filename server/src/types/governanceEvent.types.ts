import type { Types } from "mongoose";

import type {
    DecisionStatus,
} from "./projectDecision.types.js";

export const GOVERNANCE_ACTIONS = [
    "decision_approved",
] as const;

export type GovernanceAction =
    (typeof GOVERNANCE_ACTIONS)[number];

export interface GovernanceEventData {
    project: string;
    decisionId: Types.ObjectId;
    action: GovernanceAction;
    fromStatus: DecisionStatus;
    toStatus: DecisionStatus;
    actorId: string;
    occurredAt: Date;
    metadata: Record<string, unknown>;
}