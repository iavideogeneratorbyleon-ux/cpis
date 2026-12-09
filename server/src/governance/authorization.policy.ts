import { AppError } from "../utils/appError.js";

import {
  resolveTrustedIdentity,
} from "./identityContext.js";

import {
  identityHasPermission,
} from "./permissionRegistry.js";

import type {
  ActorIdentity,
  Permission,
} from "../types/identity.types.js";

export const authorizationPolicy = {
  can(
    context: unknown,
    permission: Permission
  ): boolean {
    const identity =
      resolveTrustedIdentity(context);

    if (!identity) {
      return false;
    }

    return identityHasPermission(
      identity,
      permission
    );
  },

  assertPermission(
    context: unknown,
    permission: Permission
  ): ActorIdentity {
    const identity =
      resolveTrustedIdentity(context);

    if (!identity) {
      throw new AppError(
        "Owner authorization required",
        401,
        "OWNER_UNAUTHORIZED"
      );
    }

    if (
      !identityHasPermission(
        identity,
        permission
      )
    ) {
      throw new AppError(
        "Permission denied",
        403,
        "PERMISSION_DENIED"
      );
    }

    return identity;
  },
};
