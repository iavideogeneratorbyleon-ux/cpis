import { isWellFormedPersistentString } from "./persistentData.policy.js";


import type {
  ResourceScope,
  ScopeGrant,
  ScopeGrants,
} from "../types/scope.types.js";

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

function hasExactKeys(
  value: Record<string, unknown>,
  expectedKeys: readonly string[]
): boolean {
  const actualKeys = Reflect.ownKeys(value);

  return (
    actualKeys.length === expectedKeys.length &&
    expectedKeys.every((key) =>
      Object.hasOwn(value, key)
    )
  );
}

export function isValidScopeName(
  value: unknown
): value is string {
  return (
    isWellFormedPersistentString(value) &&
    value.length > 0 &&
    value === value.trim() &&
    !value.includes("*")
  );
}

export function isValidResourceScope(
  value: unknown
): value is ResourceScope {
  if (!isPlainRecord(value)) {
    return false;
  }

  return (
    Object.hasOwn(value, "project") &&
    Object.hasOwn(value, "module") &&
    isValidScopeName(value.project) &&
    isValidScopeName(value.module)
  );
}

export function isValidScopeGrant(
  value: unknown
): value is ScopeGrant {
  if (!isPlainRecord(value)) {
    return false;
  }

  switch (value.level) {
    case "global":
      return hasExactKeys(value, ["level"]);

    case "project":
      return (
        hasExactKeys(value, ["level", "project"]) &&
        isValidScopeName(value.project)
      );

    case "module":
      return (
        hasExactKeys(value, [
          "level",
          "project",
          "module",
        ]) &&
        isValidScopeName(value.project) &&
        isValidScopeName(value.module)
      );

    default:
      return false;
  }
}

export function isValidScopeGrants(
  value: unknown
): value is ScopeGrants {
  if (!Array.isArray(value) || value.length === 0) {
    return false;
  }

  for (let index = 0; index < value.length; index++) {
    if (
      !Object.hasOwn(value, index) ||
      !isValidScopeGrant(value[index])
    ) {
      return false;
    }
  }

  return true;
}

export function scopeGrantsAllowResource(
  grants: unknown,
  resource: unknown
): boolean {
  if (
    !isValidScopeGrants(grants) ||
    !isValidResourceScope(resource)
  ) {
    return false;
  }

  return grants.some((grant) => {
    switch (grant.level) {
      case "global":
        return true;

      case "project":
        return grant.project === resource.project;

      case "module":
        return (
          grant.project === resource.project &&
          grant.module === resource.module
        );

      default:
        return false;
    }
  });
}
