import type { ActionApprovalStatus } from "../types/actionApproval.types.js";

export function canTransitionActionApproval(
  fromStatus: ActionApprovalStatus,
  toStatus: ActionApprovalStatus,
): boolean {
  switch (fromStatus) {
    case "pending":
      return toStatus === "approved" || toStatus === "rejected" ||
        toStatus === "cancelled" || toStatus === "expired";
    case "approved":
      return toStatus === "consumed" || toStatus === "expired" || toStatus === "revoked";
    default:
      return false;
  }
}
