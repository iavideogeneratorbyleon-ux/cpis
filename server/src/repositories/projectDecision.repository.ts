
import { ProjectDecision } from "../models/projectDecision.model.js";
import type { ClientSession } from "mongoose";

import type {
  CreateProjectDecisionInput,
  ProjectDecisionFilters,
  ProjectDecisionPagination,
} from "../types/projectDecision.types.js";

import type {
  ScopeGrants,
} from "../types/scope.types.js";

import {
  buildScopeQuery,
  buildScopedDecisionQuery,
} from "./projectDecisionScope.query.js";

type PersistProjectDecisionInput = CreateProjectDecisionInput & {
  proposedBy: string;
};

export const projectDecisionRepository = {
  async create(data: PersistProjectDecisionInput, session: ClientSession) {
    if (!session.inTransaction()) {
      throw new Error("Decision creation requires an active transaction");
    }
    if (
      typeof data.proposedBy !== "string" ||
      data.proposedBy.trim().length === 0
    ) {
      throw new Error("Decision creation requires proposer attribution");
    }

    const [decision] = await ProjectDecision.create([{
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
    }], { session });
    return decision;
  },

  async findById(
    id: string,
    grants: ScopeGrants,
    session?: ClientSession
  ) {
    const scopeQuery = buildScopeQuery(grants);

    const query = ProjectDecision.findOne({
      $and: [
        { _id: id },
        scopeQuery,
      ],
    }).collation({
      locale: "simple",
    });

    if (session) {
      query.session(session);
    }

    return query.lean().exec();
  },

  async findAll(
    grants: ScopeGrants,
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

    const query = buildScopedDecisionQuery(
      grants,
      filters
    );

    const [decisions, total] = await Promise.all([
      ProjectDecision.find(query)
        .collation({ locale: "simple" })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      ProjectDecision.countDocuments(query)
        .collation({ locale: "simple" })
        .exec(),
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

  async approve(
    id: string,
    approvedBy: string,
    grants: ScopeGrants,
    session: ClientSession
  ) {
    if (!session.inTransaction()) {
      throw new Error("Decision approval requires an active transaction");
    }

    const scopeQuery = buildScopeQuery(grants);

    return ProjectDecision.findOneAndUpdate(
      {
        $and: [
          {
            _id: id,
            status: "proposed",
          },
          scopeQuery,
        ],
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
      .collation({ locale: "simple" })
      .lean()
      .exec();
  },
};
