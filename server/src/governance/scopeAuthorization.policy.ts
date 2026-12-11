
import { AppError } from "../utils/appError.js";

import {
  resolveTrustedIdentity,
  resolveTrustedScopeGrants,
} from "./identityContext.js";

import {
  isValidScopeGrants,
  scopeGrantsAllowResource,
} from "./scopeRegistry.js";

import type {
  ResourceScope,
  ScopeGrants,
} from "../types/scope.types.js";

function requireGrants(
  context: unknown
): ScopeGrants {
  const identity =
    resolveTrustedIdentity(context);

  if (!identity) {
    throw new AppError(
      "Owner authorization required",
      401,
      "OWNER_UNAUTHORIZED"
    );
  }

  const grants =
    resolveTrustedScopeGrants(context);

  if (
    identity.status !== "active" ||
    !isValidScopeGrants(grants)
  ) {
    throw new AppError(
      "Scope denied",
      403,
      "SCOPE_DENIED"
    );
  }

  return grants;
}

function can(
  context: unknown,
  resource: ResourceScope
): boolean {
  const identity =
    resolveTrustedIdentity(context);

  if (
    !identity ||
    identity.status !== "active"
  ) {
    return false;
  }

  const grants =
    resolveTrustedScopeGrants(context);

  return scopeGrantsAllowResource(
    grants,
    resource
  );
}

function assertScope(
  context: unknown,
  resource: ResourceScope
): void {
  const grants = requireGrants(context);

  if (
    !scopeGrantsAllowResource(
      grants,
      resource
    )
  ) {
    throw new AppError(
      "Scope denied",
      403,
      "SCOPE_DENIED"
    );
  }
}

export const scopeAuthorizationPolicy = {
  requireGrants,
  can,
  assertScope,
};
