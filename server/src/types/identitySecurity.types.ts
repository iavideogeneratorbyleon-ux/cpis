import type { ActorType } from "./identity.types.js";

export interface IdentityKey {
  readonly actorType: ActorType;
  readonly actorId: string;
}

export const SECURITY_STATUSES = ["active", "revoked"] as const;
export type IdentitySecurityStatus = (typeof SECURITY_STATUSES)[number];

export interface IdentitySecurityState extends IdentityKey {
  status: IdentitySecurityStatus;
  generation: number;
  fenceVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export function isSecurityCounter(value: unknown, minimum = 1): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}
