
import type {
  DecisionStatus,
} from "../types/projectDecision.types.js";

import { AppError } from "../utils/appError.js";

const ALLOWED_TRANSITIONS: Record<
  DecisionStatus,
  readonly DecisionStatus[]
> = {
  proposed: ["approved", "rejected"],
  approved: ["deprecated"],
  rejected: [],
  deprecated: [],
};

export const decisionTransitionPolicy = {
  canTransition(
    currentStatus: DecisionStatus,
    nextStatus: DecisionStatus
  ): boolean {
    return ALLOWED_TRANSITIONS[
      currentStatus
    ].includes(nextStatus);
  },

  assertTransition(
    currentStatus: DecisionStatus,
    nextStatus: DecisionStatus
  ): void {
    if (
      !this.canTransition(
        currentStatus,
        nextStatus
      )
    ) {
      throw new AppError(
        `Decision cannot transition from ${currentStatus} to ${nextStatus}`,
        409,
        "INVALID_DECISION_TRANSITION"
      );
    }
  },
};
