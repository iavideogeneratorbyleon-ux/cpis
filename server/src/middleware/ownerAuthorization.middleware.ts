
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { AppError } from "../utils/appError.js";

import {
  authenticateOwner,
  resolveTrustedIdentity,
  invalidateAuthorizationContext,
} from "../governance/identityContext.js";

export const ownerAuthorizationMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const context = authenticateOwner(
      req.get("x-cpis-owner-key")
    );

    const identity = resolveTrustedIdentity(context);

    if (!identity) {
      invalidateAuthorizationContext(context);

      throw new AppError(
        "Owner authorization required",
        401,
        "OWNER_UNAUTHORIZED"
      );
    }

    const cleanup = (): void => {
      invalidateAuthorizationContext(context);

      delete res.locals.authorizationContext;
      delete res.locals.ownerId;

      res.off("finish", cleanup);
      res.off("close", cleanup);
    };

    res.once("finish", cleanup);
    res.once("close", cleanup);

    res.locals.ownerId = identity.actorId;
    res.locals.authorizationContext = context;
  } catch (error) {
    next(error);
    return;
  }

  next();
};
