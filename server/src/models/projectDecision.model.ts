
import { Schema, model } from "mongoose";

import {
  DECISION_CATEGORIES,
  DECISION_STATUSES,
  IMPACT_LEVELS,
} from "../types/projectDecision.types.js";

const projectDecisionSchema = new Schema(
  {
    project: {
      type: String,
      required: true,
      trim: true,
    },

    module: {
      type: String,
      required: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    rationale: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      enum: DECISION_CATEGORIES,
      required: true,
    },

    status: {
      type: String,
      enum: DECISION_STATUSES,
      default: "proposed",
      required: true,
    },

    impact: {
      type: String,
      enum: IMPACT_LEVELS,
      required: true,
    },

    source: {
      type: String,
      required: true,
      trim: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    relatedDecisions: {
      type: [
        {
          type: Schema.Types.ObjectId,
          ref: "ProjectDecision",
        },
      ],
      default: [],
    },

    supersedes: {
      type: Schema.Types.ObjectId,
      ref: "ProjectDecision",
      default: null,
    },

    proposedBy: {
      type: String,
      trim: true,
      immutable: true,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    approvedBy: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "project_decisions",
  }
);

projectDecisionSchema.index({
  project: 1,
  module: 1,
  status: 1,
});

projectDecisionSchema.index({
  project: 1,
  category: 1,
});

projectDecisionSchema.index({
  tags: 1,
});

export const ProjectDecision = model(
  "ProjectDecision",
  projectDecisionSchema
);
