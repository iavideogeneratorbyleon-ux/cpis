
import { Router } from "express";

import { projectDecisionController } from "../controllers/projectDecision.controller.js";
import { ownerAuthorizationMiddleware } from "../middleware/ownerAuthorization.middleware.js";

const router = Router();

router.post(
  "/",
  ownerAuthorizationMiddleware,
  projectDecisionController.create
);

router.get(
  "/",
  ownerAuthorizationMiddleware,
  projectDecisionController.getAll
);

router.get(
  "/:id",
  ownerAuthorizationMiddleware,
  projectDecisionController.getById
);

router.patch(
  "/:id/approve",
  ownerAuthorizationMiddleware,
  projectDecisionController.approve
);

export default router;
