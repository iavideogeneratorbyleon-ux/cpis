import { ProjectDecision } from "../models/projectDecision.model.js";
import type { ClientSession } from "mongoose";

import type {
  CreateProjectDecisionInput,
  ProjectDecisionFilters,
  ProjectDecisionPagination,
} from "../types/projectDecision.types.js";

type PersistProjectDecisionInput = CreateProjectDecisionInput & {
  proposedBy: string;
};

export const projectDecisionRepository = {
  async create(data: PersistProjectDecisionInput) {
    if (
      typeof data.proposedBy !== "string" ||
      data.proposedBy.trim().length === 0
    ) {
      throw new Error("Decision creation requires proposer attribution");
    }
    return ProjectDecision.create({
      project: data.project,
      module: data.module,
      title: data.title,
      description: data.description,
      rationale: data.rationale,
      category: data.category,
      impact: data.impact,
      source: data.source,
      proposedBy: data.proposedBy.trim(),
      tags: data.tags ?? [],
      status: "proposed",
    });
  },

  async findById(id: string, session?: ClientSession) {
    const query = ProjectDecision.findById(id);

    if (session) {
      query.session(session);
    }

    return query.lean().exec();
  },

  async findAll(
    filters: ProjectDecisionFilters = {},
    pagination: ProjectDecisionPagination = {}
  ) {
    const requestedPage = pagination.page ?? 1;
    const requestedLimit = pagination.limit ?? 20;

    const page = Number.isSafeInteger(requestedPage)
      ? Math.max(1, requestedPage)
      : 1;

    const limit = Number.isSafeInteger(requestedLimit)
      ? Math.min(100, Math.max(1, requestedLimit))
      : 20;

    const skip = (page - 1) * limit;

    const query = {
      ...(filters.project && {
        project: filters.project,
      }),

      ...(filters.module && {
        module: filters.module,
      }),

      ...(filters.category && {
        category: filters.category,
      }),

      ...(filters.status && {
        status: filters.status,
      }),

      ...(filters.impact && {
        impact: filters.impact,
      }),

      ...(filters.tags?.length && {
        tags: { $all: filters.tags },
      }),
    };

    const [decisions, total] = await Promise.all([
      ProjectDecision.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      ProjectDecision.countDocuments(query).exec(),
    ]);

    return {
      decisions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async approve(id: string, approvedBy: string, session: ClientSession) {
    if (!session.inTransaction()) {
      throw new Error("Decision approval requires an active transaction");
    }

    return ProjectDecision.findOneAndUpdate(
      {
        _id: id,
        status: "proposed",
      },
      {
        $set: {
          status: "approved",
          approvedBy,
          approvedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .lean()
      .exec();
  },
};
