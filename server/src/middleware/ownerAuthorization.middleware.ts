
import { timingSafeEqual } from "node:crypto";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { AppError } from "../utils/appError.js";

export const ownerAuthorizationMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const expectedKey =
    process.env.CPIS_OWNER_API_KEY;

  const ownerId =
    process.env.CPIS_OWNER_ID;

  if (
    !expectedKey ||
    !/^[a-f0-9]{64}$/.test(expectedKey) ||
    !ownerId?.trim()
  ) {
    next(
      new AppError(
        "Owner authorization is not configured",
        503,
        "OWNER_AUTH_NOT_CONFIGURED"
      )
    );

    return;
  }

  const providedKey =
    req.get("x-cpis-owner-key");

  if (
    !providedKey ||
    !/^[a-f0-9]{64}$/.test(providedKey)
  ) {
    next(
      new AppError(
        "Owner authorization required",
        401,
        "OWNER_UNAUTHORIZED"
      )
    );

    return;
  }

  const expectedBuffer = Buffer.from(
    expectedKey,
    "hex"
  );

  const providedBuffer = Buffer.from(
    providedKey,
    "hex"
  );

  const isAuthorized = timingSafeEqual(
    expectedBuffer,
    providedBuffer
  );

  if (!isAuthorized) {
    next(
      new AppError(
        "Owner authorization required",
        401,
        "OWNER_UNAUTHORIZED"
      )
    );

    return;
  }

  res.locals.ownerId = ownerId.trim();

  next();
};
