
import { Router } from "express";

import { projectDecisionController } from "../controllers/projectDecision.controller.js";
import { ownerAuthorizationMiddleware } from "../middleware/ownerAuthorization.middleware.js";

const router = Router();

router.post(
  "/",
  projectDecisionController.create
);

router.get(
  "/",
  projectDecisionController.getAll
);

router.get(
  "/:id",
  projectDecisionController.getById
);

router.patch(
  "/:id/approve",
  ownerAuthorizationMiddleware,
  projectDecisionController.approve
);

export default router;
