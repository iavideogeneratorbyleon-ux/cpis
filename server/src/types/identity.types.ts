export const ACTOR_TYPES = [
  "human",
  "agent",
  "system",
] as const;

export type ActorType =
  (typeof ACTOR_TYPES)[number];

export const IDENTITY_STATUSES = [
  "active",
  "inactive",
] as const;

export type IdentityStatus =
  (typeof IDENTITY_STATUSES)[number];

export const PERMISSIONS = [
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
] as const;

export type Permission =
  (typeof PERMISSIONS)[number];

export const ROLES = [
  "project_owner",
  "decision_contributor",
  "decision_observer",
] as const;

export type Role =
  (typeof ROLES)[number];

export interface ActorIdentity {
  readonly actorId: string;
  readonly actorType: ActorType;
  readonly roles: readonly Role[];
  readonly status: IdentityStatus;
}

declare const authorizationContextBrand: unique symbol;

export type AuthorizationContext = Readonly<{
  [authorizationContextBrand]: true;
}>;
