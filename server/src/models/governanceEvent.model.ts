import { Schema, model } from "mongoose";

import {
    GOVERNANCE_ACTIONS,
} from "../types/governanceEvent.types.js";

import type {
    GovernanceEventData,
} from "../types/governanceEvent.types.js";

import {
    DECISION_STATUSES,
} from "../types/projectDecision.types.js";

const governanceEventSchema =
    new Schema<GovernanceEventData>(
        {
            project: {
                type: String,
                required: true,
                trim: true,
                immutable: true,
            },

            decisionId: {
                type: Schema.Types.ObjectId,
                ref: "ProjectDecision",
                required: true,
                immutable: true,
            },

            action: {
                type: String,
                enum: GOVERNANCE_ACTIONS,
                required: true,
                immutable: true,
            },

            fromStatus: {
                type: String,
                enum: DECISION_STATUSES,
                required: true,
                immutable: true,
            },

            toStatus: {
                type: String,
                enum: DECISION_STATUSES,
                required: true,
                immutable: true,
            },

            actorId: {
                type: String,
                required: true,
                trim: true,
                immutable: true,
            },

            occurredAt: {
                type: Date,
                required: true,
                immutable: true,
            },

            metadata: {
                type: Schema.Types.Mixed,
                default: () => ({}),
                immutable: true,
            },
        },
        {
            collection: "project_governance_events",
            versionKey: false,
            minimize: false,
        }
    );

governanceEventSchema.index({
    decisionId: 1,
    occurredAt: -1,
});

governanceEventSchema.index({
    project: 1,
    occurredAt: -1,
});

export const GovernanceEvent = model<GovernanceEventData>(
    "GovernanceEvent",
    governanceEventSchema
);