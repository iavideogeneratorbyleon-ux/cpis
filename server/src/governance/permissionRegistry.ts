import {
  PERMISSIONS,
  ROLES,
} from "../types/identity.types.js";

import type {
  ActorIdentity,
  Permission,
  Role,
} from "../types/identity.types.js";

const ROLE_PERMISSIONS: Readonly<
  Record<Role, readonly Permission[]>
> = Object.freeze({
  project_owner: Object.freeze([
    "decision:read",
    "decision:create",
    "decision:approve",
    "action_approval:read",
    "action_approval:request",
    "action_approval:approve",
    "action_approval:reject",
    "action_approval:cancel",
    "action_approval:consume",
    "action_approval:revoke",
    "identity_security:read",
    "identity_security:revoke",
  ] as const),

  decision_contributor: Object.freeze([
    "decision:read",
    "decision:create",
  ] as const),

  decision_observer: Object.freeze([
    "decision:read",
  ] as const),
});

export function isKnownRole(
  value: unknown
): value is Role {
  return ROLES.some(
    (role) => role === value
  );
}

export function isKnownPermission(
  value: unknown
): value is Permission {
  return PERMISSIONS.some(
    (permission) => permission === value
  );
}

export function roleHasPermission(
  role: unknown,
  permission: unknown
): boolean {
  if (
    !isKnownRole(role) ||
    !isKnownPermission(permission)
  ) {
    return false;
  }

  return ROLE_PERMISSIONS[role].includes(
    permission
  );
}

export function identityHasPermission(
  identity: ActorIdentity,
  permission: unknown
): boolean {
  if (
    !identity ||
    identity.status !== "active" ||
    !isKnownPermission(permission) ||
    !Array.isArray(identity.roles) ||
    identity.roles.length === 0 ||
    !identity.roles.every(isKnownRole)
  ) {
    return false;
  }

  return identity.roles.some(
    (role) => roleHasPermission(
      role,
      permission
    )
  );
}
