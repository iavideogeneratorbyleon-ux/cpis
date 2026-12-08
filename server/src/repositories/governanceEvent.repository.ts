import type { ClientSession } from "mongoose";

import {
    GovernanceEvent,
} from "../models/governanceEvent.model.js";

import type {
    GovernanceEventData,
} from "../types/governanceEvent.types.js";

export const governanceEventRepository = {

    async create(
        data: GovernanceEventData,
        session: ClientSession
    ) {
        if (!session.inTransaction()) {
            throw new Error(
                "Governance events require an active transaction"
            );
        }

        const event = new GovernanceEvent(data);

        await event.save({ session });

        return event.toObject();
    },

};