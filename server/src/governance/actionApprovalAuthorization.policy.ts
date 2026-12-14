import { AppError } from "../utils/appError.js";

import { authorizationPolicy } from "./authorization.policy.js";

import { scopeAuthorizationPolicy } from "./scopeAuthorization.policy.js";

import type { ActionApprovalData } from "../types/actionApproval.types.js";

import type {
  ActorIdentity,
  AuthorizationContext,
  Permission,
} from "../types/identity.types.js";

import type { ResourceScope } from "../types/scope.types.js";

export type ActionApprovalOperation =
  | "read"
  | "request"
  | "approve"
  | "reject"
  | "cancel"
  | "consume"
  | "revoke";

const OPERATION_PERMISSIONS: Readonly<
  Record<ActionApprovalOperation, Permission>
> = Object.freeze({
  read: "action_approval:read",
  request: "action_approval:request",
  approve: "action_approval:approve",
  reject: "action_approval:reject",
  cancel: "action_approval:cancel",
  consume: "action_approval:consume",
  revoke: "action_approval:revoke",
});

function resolveOperationPermission(
  operation: unknown
): Permission | undefined {
  if (
    typeof operation !== "string" ||
    !Object.hasOwn(OPERATION_PERMISSIONS, operation)
  ) {
    return undefined;
  }

  return OPERATION_PERMISSIONS[
    operation as ActionApprovalOperation
  ];
}

function hasNonEmptyId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function isMatchingRequester(
  identity: ActorIdentity,
  approval: ActionApprovalData
): boolean {
  if (
    !hasNonEmptyId(identity.actorId) ||
    !hasNonEmptyId(approval.requestedBy)
  ) {
    return false;
  }

  return (
    identity.actorId === approval.requestedBy &&
    identity.actorType === approval.requestedByType
  );
}

function isSelfApproval(
  identity: ActorIdentity,
  approval: ActionApprovalData
): boolean {
  if (
    !hasNonEmptyId(identity.actorId) ||
    !hasNonEmptyId(approval.requestedBy)
  ) {
    return true;
  }

  return identity.actorId === approval.requestedBy;
}

export function assertActionApprovalPermission(
  context: AuthorizationContext,
  operation: ActionApprovalOperation
): ActorIdentity {
  const permission =
    resolveOperationPermission(operation);

  if (!permission) {
    authorizationPolicy.assertPermission(
      context,
      undefined as unknown as Permission
    );

    throw new AppError(
      "Permission denied",
      403,
      "PERMISSION_DENIED"
    );
  }

  return authorizationPolicy.assertPermission(
    context,
    permission
  );
}

export function assertActionApprovalResourceAuthorization(
  context: AuthorizationContext,
  operation: ActionApprovalOperation,
  approval: ActionApprovalData
): ActorIdentity {
  const identity =
    assertActionApprovalPermission(
      context,
      operation
    );

  const resourceScope =
    approval && typeof approval === "object"
      ? {
          project: approval.project,
          module: approval.module,
        }
      : (approval as unknown as ResourceScope);

  scopeAuthorizationPolicy.assertScope(
    context,
    resourceScope
  );

  switch (operation) {
    case "read":
    case "request":
    case "reject":
    case "revoke":
      return identity;

    case "approve":
      if (isSelfApproval(identity, approval)) {
        throw new AppError(
          "Requester cannot approve their own action approval request",
          403,
          "SELF_APPROVAL_DENIED"
        );
      }

      return identity;

    case "cancel": {
      const isOwner =
        Array.isArray(identity.roles) &&
        identity.roles.includes("project_owner");

      if (
        !isOwner &&
        !isMatchingRequester(identity, approval)
      ) {
        throw new AppError(
          "Actor is not authorized to cancel this action approval request",
          403,
          "ACTION_APPROVAL_CANCEL_DENIED"
        );
      }

      return identity;
    }

    case "consume":
      if (!isMatchingRequester(identity, approval)) {
        throw new AppError(
          "Only the original requester can consume this action approval",
          403,
          "ACTION_APPROVAL_CONSUME_DENIED"
        );
      }

      return identity;

    default:
      throw new AppError(
        "Permission denied",
        403,
        "PERMISSION_DENIED"
      );
  }
}
