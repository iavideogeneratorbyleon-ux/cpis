
import mongoose, { isValidObjectId } from "mongoose";

import type { ClientSession } from "mongoose";
import { projectDecisionRepository } from "../repositories/projectDecision.repository.js";
import { governanceEventRepository } from "../repositories/governanceEvent.repository.js";

import { AppError } from "../utils/appError.js";

import {
  DECISION_CATEGORIES,
  IMPACT_LEVELS,
} from "../types/projectDecision.types.js";
import { decisionTransitionPolicy } from "../governance/decisionTransition.policy.js";

import type {
  CreateProjectDecisionInput,
  ProjectDecisionFilters,
  ProjectDecisionPagination,
} from "../types/projectDecision.types.js";

import { authorizationPolicy } from "../governance/authorization.policy.js";

import { scopeAuthorizationPolicy } from "../governance/scopeAuthorization.policy.js";

import type { AuthorizationContext } from "../types/identity.types.js";

import type { ScopeGrants } from "../types/scope.types.js";

const validateRequiredString = (value: unknown, field: string): string => {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400, "VALIDATION_ERROR");
  }

  return value.trim();
};

async function findDecisionById(
  id: string,
  grants: ScopeGrants,
  session?: ClientSession
) {
  if (!isValidObjectId(id)) {
    throw new AppError("Invalid decision ID", 400, "INVALID_ID");
  }

  const decision = await projectDecisionRepository.findById(
    id,
    grants,
    session
  );

  if (!decision) {
    throw new AppError("Project decision not found", 404, "DECISION_NOT_FOUND");
  }

  return decision;
}

export const projectDecisionService = {
  async createDecision(
    data: CreateProjectDecisionInput,
    context: AuthorizationContext
  ) {
    const identity = authorizationPolicy.assertPermission(
      context,
      "decision:create"
    );

    scopeAuthorizationPolicy.requireGrants(context);

    if (!data || typeof data !== "object") {
      throw new AppError("Decision data is required", 400, "VALIDATION_ERROR");
    }

    const project = validateRequiredString(data.project, "project");

    const module = validateRequiredString(data.module, "module");

    scopeAuthorizationPolicy.assertScope(context, {
      project,
      module,
    });

    const title = validateRequiredString(data.title, "title");

    const description = validateRequiredString(data.description, "description");

    const rationale = validateRequiredString(data.rationale, "rationale");

    const source = validateRequiredString(data.source, "source");

    if (!DECISION_CATEGORIES.includes(data.category)) {
      throw new AppError("Invalid decision category", 400, "INVALID_CATEGORY");
    }

    if (!IMPACT_LEVELS.includes(data.impact)) {
      throw new AppError("Invalid impact level", 400, "INVALID_IMPACT");
    }

    if (
      data.tags !== undefined &&
      (!Array.isArray(data.tags) ||
        !data.tags.every((tag) => typeof tag === "string"))
    ) {
      throw new AppError(
        "Tags must be an array of strings",
        400,
        "INVALID_TAGS"
      );
    }

    const tags = [
      ...new Set((data.tags ?? []).map((tag) => tag.trim()).filter(Boolean)),
    ];

    return projectDecisionRepository.create({
      project,
      module,
      title,
      description,
      rationale,
      category: data.category,
      impact: data.impact,
      source,
      proposedBy: identity.actorId,
      tags,
    });
  },

  async getDecisionById(id: string, context: AuthorizationContext) {
    authorizationPolicy.assertPermission(context, "decision:read");

    const grants =
      scopeAuthorizationPolicy.requireGrants(context);

    return findDecisionById(id, grants);
  },

  async approveDecision(id: string, context: AuthorizationContext) {
    authorizationPolicy.assertPermission(
      context,
      "decision:approve"
    );

    scopeAuthorizationPolicy.requireGrants(context);

    const session = await mongoose.startSession();

    try {
      return await session.withTransaction(async () => {
        const identity = authorizationPolicy.assertPermission(
          context,
          "decision:approve"
        );

        const grants =
          scopeAuthorizationPolicy.requireGrants(context);

        const approver = identity.actorId;

        const decision = await findDecisionById(
          id,
          grants,
          session
        );

        decisionTransitionPolicy.assertTransition(decision.status, "approved");

        const approvedDecision = await projectDecisionRepository.approve(
          id,
          approver,
          grants,
          session
        );

        if (!approvedDecision) {
          throw new AppError(
            "Decision status changed during approval",
            409,
            "DECISION_STATE_CONFLICT"
          );
        }

        if (!approvedDecision.approvedAt) {
          throw new Error(
            "Approved decision is missing its approval timestamp"
          );
        }

        await governanceEventRepository.create(
          {
            project: approvedDecision.project,
            decisionId: approvedDecision._id,
            action: "decision_approved",
            fromStatus: decision.status,
            toStatus: approvedDecision.status,
            actorId: approver,
            occurredAt: approvedDecision.approvedAt,
            metadata: {},
          },
          session
        );

        return approvedDecision;
      });
    } finally {
      await session.endSession();
    }
  },

  async getDecisions(
    context: AuthorizationContext,
    filters: ProjectDecisionFilters = {},
    pagination: ProjectDecisionPagination = {}
  ) {
    authorizationPolicy.assertPermission(context, "decision:read");

    const grants =
      scopeAuthorizationPolicy.requireGrants(context);

    return projectDecisionRepository.findAll(
      grants,
      filters,
      pagination
    );
  },
};
