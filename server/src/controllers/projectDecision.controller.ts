import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { projectDecisionService } from "../services/projectDecision.service.js";

import { AppError } from "../utils/appError.js";

import {
  DECISION_CATEGORIES,
  DECISION_STATUSES,
  IMPACT_LEVELS,
} from "../types/projectDecision.types.js";

import type {
  ProjectDecisionFilters,
} from "../types/projectDecision.types.js";

import {
  resolveTrustedIdentity,
} from "../governance/identityContext.js";

import type {
  AuthorizationContext,
} from "../types/identity.types.js";

const requireAuthorizationContext = (
  res: Response
): AuthorizationContext => {
  const context: unknown =
    res.locals.authorizationContext;

  if (!resolveTrustedIdentity(context)) {
    throw new AppError(
      "Owner authorization required",
      401,
      "OWNER_UNAUTHORIZED"
    );
  }

  return context as AuthorizationContext;
};

const readQueryString = (
  value: unknown,
  field: string
): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    throw new AppError(
      `Invalid query parameter: ${field}`,
      400,
      "INVALID_QUERY"
    );
  }

  return value.trim();
};

const readPositiveInteger = (
  value: unknown,
  field: string,
  defaultValue: number,
  maximum: number
): number => {
  const raw = readQueryString(value, field);

  if (raw === undefined) {
    return defaultValue;
  }

  const parsed = Number(raw);

  if (
    !/^\d+$/.test(raw) ||
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum
  ) {
    throw new AppError(
      `Invalid pagination parameter: ${field}`,
      400,
      "INVALID_PAGINATION"
    );
  }

  return parsed;
};

const readEnum = <T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[]
): T | undefined => {
  const parsed = readQueryString(value, field);

  if (parsed === undefined) {
    return undefined;
  }

  const match = allowed.find(
    (item) => item === parsed
  );

  if (match === undefined) {
    throw new AppError(
      `Invalid value for ${field}`,
      400,
      "INVALID_QUERY"
    );
  }

  return match;
};

export const projectDecisionController = {
  async create(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const decision =
  await projectDecisionService.createDecision(
    req.body,
    requireAuthorizationContext(res)
  );

      res.status(201).json({
        success: true,
        data: decision,
      });
    } catch (error) {
      next(error);
    }
  },

  async getById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const id = req.params.id;

      if (
        typeof id !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(id)
      ) {
        throw new AppError(
          "Invalid decision ID",
          400,
          "INVALID_ID"
        );
      }

      const decision =
  await projectDecisionService.getDecisionById(
    id,
    requireAuthorizationContext(res)
  );

      res.status(200).json({
        success: true,
        data: decision,
      });
    } catch (error) {
      next(error);
    }
  },

  async getAll(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const tags = readQueryString(
        req.query.tags,
        "tags"
      );

      const filters: ProjectDecisionFilters = {
        project: readQueryString(
          req.query.project,
          "project"
        ),

        module: readQueryString(
          req.query.module,
          "module"
        ),

        category: readEnum(
          req.query.category,
          "category",
          DECISION_CATEGORIES
        ),

        status: readEnum(
          req.query.status,
          "status",
          DECISION_STATUSES
        ),

        impact: readEnum(
          req.query.impact,
          "impact",
          IMPACT_LEVELS
        ),

        tags: tags
          ?.split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      };

      const pagination = {
        page: readPositiveInteger(
          req.query.page,
          "page",
          1,
          10000
        ),

        limit: readPositiveInteger(
          req.query.limit,
          "limit",
          20,
          100
        ),
      };

      const result =
  await projectDecisionService.getDecisions(
    requireAuthorizationContext(res),
    filters,
    pagination
  );

      res.status(200).json({
        success: true,
        data: result.decisions,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  },

async approve(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id;

    if (
      typeof id !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(id)
    ) {
      throw new AppError(
        "Invalid decision ID",
        400,
        "INVALID_ID"
      );
    }
    const decision =
    await projectDecisionService.approveDecision(
      id,
      requireAuthorizationContext(res)
    );

    res.status(200).json({
      success: true,
      data: decision,
    });
  } catch (error) {
    next(error);
  }
},
};
