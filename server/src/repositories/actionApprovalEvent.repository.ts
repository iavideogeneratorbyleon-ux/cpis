import type { ClientSession } from "mongoose";

import { ActionApprovalEvent } from "../models/actionApprovalEvent.model.js";
import type {
  ActionApprovalEventData,
  CreateActionApprovalEventData,
} from "../types/actionApprovalEvent.types.js";

export interface ActionApprovalEventRepository {
  create(data: CreateActionApprovalEventData, session: ClientSession): Promise<ActionApprovalEventData>;
}

export const actionApprovalEventRepository: ActionApprovalEventRepository = {
  async create(data, session) {
    if (!session.inTransaction()) {
      throw new Error("Action approval events require an active transaction");
    }
    const event = new ActionApprovalEvent({
      approvalId: data.approvalId,
      project: data.project,
      module: data.module,
      action: data.action,
      actorId: data.actorId,
      fromStatus: data.fromStatus,
      toStatus: data.toStatus,
      actionFingerprint: data.actionFingerprint,
      occurredAt: data.occurredAt,
    });
    await event.save({ session });
    return event.toObject();
  },
};
