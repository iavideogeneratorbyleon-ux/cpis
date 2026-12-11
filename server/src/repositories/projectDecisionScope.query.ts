
import { AppError } from "../utils/appError.js";

import {
  isValidScopeGrants,
  isValidScopeName,
} from "../governance/scopeRegistry.js";

import {
  DECISION_CATEGORIES,
  DECISION_STATUSES,
  IMPACT_LEVELS,
} from "../types/projectDecision.types.js";

import type {
  ProjectDecisionFilters,
} from "../types/projectDecision.types.js";

import type {
  ScopeGrants,
} from "../types/scope.types.js";

type DecisionQuery = Record<string, unknown>;

const ALLOWED_FILTER_KEYS = new Set([
  "project",
  "module",
  "category",
  "status",
  "impact",
  "tags",
]);

// ECMAScript trim whitespace characters.
const SCOPE_TRIM_CHARACTERS =
  "\u0009\u000A\u000B\u000C\u000D" +
  "\u0020\u00A0\u1680" +
  "\u2000\u2001\u2002\u2003\u2004" +
  "\u2005\u2006\u2007\u2008\u2009\u200A" +
  "\u2028\u2029\u202F\u205F\u3000\uFEFF";

function invalidQuery(): never {
  throw new AppError(
    "Invalid decision query",
    400,
    "INVALID_QUERY"
  );
}

function isPlainRecord(
  value: unknown
): value is Record<string, unknown> {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function validScopeFieldExpression(
  field: "project" | "module"
): DecisionQuery {
  const reference = `$${field}`;

  return {
    $cond: [
      {
        $eq: [
          { $type: reference },
          "string",
        ],
      },
      {
        $and: [
          {
            $ne: [reference, ""],
          },
          {
            $eq: [
              reference,
              {
                $trim: {
                  input: reference,
                  chars: SCOPE_TRIM_CHARACTERS,
                },
              },
            ],
          },
          {
            $eq: [
              {
                $indexOfCP: [
                  reference,
                  "*",
                ],
              },
              -1,
            ],
          },
        ],
      },
      false,
    ],
  };
}

function validResourceQuery(): DecisionQuery {
  return {
    $expr: {
      $and: [
        validScopeFieldExpression("project"),
        validScopeFieldExpression("module"),
      ],
    },
  };
}

export function buildScopeQuery(
  grants: ScopeGrants
): DecisionQuery {
  if (!isValidScopeGrants(grants)) {
    throw new AppError(
      "Scope denied",
      403,
      "SCOPE_DENIED"
    );
  }

  const resourceQuery = validResourceQuery();

  if (
    grants.some(
      (grant) => grant.level === "global"
    )
  ) {
    return resourceQuery;
  }

  const alternatives: DecisionQuery[] = [];

  for (const grant of grants) {
    switch (grant.level) {
      case "project":
        alternatives.push({
          project: grant.project,
        });
        break;

      case "module":
        alternatives.push({
          project: grant.project,
          module: grant.module,
        });
        break;
    }
  }

  if (alternatives.length === 0) {
    throw new AppError(
      "Scope denied",
      403,
      "SCOPE_DENIED"
    );
  }

  return {
    $and: [
      resourceQuery,
      {
        $or: alternatives,
      },
    ],
  };
}

export function buildDecisionFilterQuery(
  filters: ProjectDecisionFilters = {}
): DecisionQuery {
  if (!isPlainRecord(filters)) {
    invalidQuery();
  }

  for (const key of Reflect.ownKeys(filters)) {
    if (
      typeof key !== "string" ||
      !ALLOWED_FILTER_KEYS.has(key)
    ) {
      invalidQuery();
    }
  }

  const query: DecisionQuery = {};

  if (filters.project !== undefined) {
    if (!isValidScopeName(filters.project)) {
      invalidQuery();
    }

    query.project = filters.project;
  }

  if (filters.module !== undefined) {
    if (!isValidScopeName(filters.module)) {
      invalidQuery();
    }

    query.module = filters.module;
  }

  if (filters.category !== undefined) {
    if (
      !DECISION_CATEGORIES.some(
        (category) => category === filters.category
      )
    ) {
      invalidQuery();
    }

    query.category = filters.category;
  }

  if (filters.status !== undefined) {
    if (
      !DECISION_STATUSES.some(
        (status) => status === filters.status
      )
    ) {
      invalidQuery();
    }

    query.status = filters.status;
  }

  if (filters.impact !== undefined) {
    if (
      !IMPACT_LEVELS.some(
        (impact) => impact === filters.impact
      )
    ) {
      invalidQuery();
    }

    query.impact = filters.impact;
  }

  if (filters.tags !== undefined) {
    if (!Array.isArray(filters.tags)) {
      invalidQuery();
    }

    const tags: string[] = [];

    for (
      let index = 0;
      index < filters.tags.length;
      index++
    ) {
      const tag = filters.tags[index];

      if (
        !Object.hasOwn(filters.tags, index) ||
        typeof tag !== "string" ||
        tag.length === 0 ||
        tag !== tag.trim()
      ) {
        invalidQuery();
      }

      tags.push(tag);
    }

    if (tags.length > 0) {
      query.tags = {
        $all: tags,
      };
    }
  }

  return query;
}

export function buildScopedDecisionQuery(
  grants: ScopeGrants,
  filters: ProjectDecisionFilters = {}
): DecisionQuery {
  const scopeQuery =
    buildScopeQuery(grants);

  const filterQuery =
    buildDecisionFilterQuery(filters);

  if (
    Object.keys(filterQuery).length === 0
  ) {
    return scopeQuery;
  }

  return {
    $and: [
      scopeQuery,
      filterQuery,
    ],
  };
}
