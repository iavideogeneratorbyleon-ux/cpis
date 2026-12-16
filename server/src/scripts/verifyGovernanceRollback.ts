import dotenv from "dotenv";
import mongoose from "mongoose";
import assert from "node:assert/strict";

import { connectDatabase } from "../config/database.js";

import { ProjectDecision } from "../models/projectDecision.model.js";
import { GovernanceEvent } from "../models/governanceEvent.model.js";

import { projectDecisionService } from "../services/projectDecision.service.js";
import { governanceEventRepository } from "../repositories/governanceEvent.repository.js";

import {
  authenticateOwner,
  resolveTrustedIdentity,
  invalidateAuthorizationContext,
} from "../governance/identityContext.js";

dotenv.config();

const CONTROLLED_FAILURE = "CPIS_TX_012_CONTROLLED_EVENT_FAILURE";

let passed = 0;

let identityPassed = 0;

function passIdentity(message: string): void {
  identityPassed++;
  console.log(`PASS IDENTITY: ${message}`);
}

function pass(message: string) {
  passed++;
  console.log(`PASS: ${message}`);
}

async function verifyGovernanceRollback() {
  const originalCreate = governanceEventRepository.create;

  await connectDatabase();
  const context = await authenticateOwner(process.env.CPIS_OWNER_API_KEY);

  try {
    const identity = resolveTrustedIdentity(context);

    assert.ok(identity);
    assert.equal(identity.actorType, "human");
    assert.ok(identity.roles.includes("project_owner"));

    const ownerId = identity.actorId;

    passIdentity("Trusted owner identity authenticated");

    assert.equal(mongoose.connection.name, "cpis", "Unexpected database");
    const decision = await projectDecisionService.createDecision(
      {
        project: "cpis-test",
        module: "governance",
        title: "Transactional rollback test",
        description: "Verify rollback when governance event creation fails.",
        rationale:
          "Validate atomic decision approval under controlled failure.",
        category: "security",
        impact: "high",
        source: "CPIS MB-005 Rollback Test",
        tags: ["test", "governance", "rollback", "cpis-chg-002"],
      },
      context
    );

    assert.equal(decision.proposedBy, ownerId);

    passIdentity("Created decision has authenticated proposer");

    const decisionId = decision._id.toString();

    console.log(`Test Decision ID: ${decisionId}`);

    const before = await ProjectDecision.findById(decisionId).lean().exec();

    assert.ok(before);
    assert.equal(before.status, "proposed");

    pass("Initial decision is proposed");

    assert.equal(before.proposedBy, ownerId);

    passIdentity("Persisted proposer matches authenticated owner");

    const initialEventCount = await GovernanceEvent.countDocuments({
      decisionId: decision._id,
    });

    assert.equal(initialEventCount, 0);

    pass("No initial governance events");

    let failureReached = false;

    governanceEventRepository.create = async (data, session) => {
      assert.equal(data.decisionId.toString(), decisionId);

      assert.ok(session.inTransaction());

      const uncommittedDecision = await ProjectDecision.findById(decisionId)
        .session(session)
        .lean()
        .exec();

      assert.ok(uncommittedDecision);

      assert.equal(uncommittedDecision.status, "approved");

      assert.equal(uncommittedDecision.approvedBy, ownerId);

      assert.equal(uncommittedDecision.proposedBy, ownerId);

      assert.equal(data.actorId, ownerId);

      assert.ok(uncommittedDecision.approvedAt);

      failureReached = true;

      throw new Error(CONTROLLED_FAILURE);
    };

    try {
      await assert.rejects(
        () => projectDecisionService.approveDecision(decisionId, context),
        {
          message: CONTROLLED_FAILURE,
        }
      );
    } finally {
      governanceEventRepository.create = originalCreate;
    }

    assert.equal(failureReached, true);

    passIdentity("Uncommitted approval and event attribution verified");

    pass("TX-012: Active transaction verified");

    pass("TX-012: Uncommitted approval verified before failure");

    pass("TX-012: Controlled failure propagated");

    const after = await ProjectDecision.findById(decisionId).lean().exec();

    assert.ok(after);

    assert.equal(after.status, "proposed");

    pass("TX-013: Decision status rolled back");

    assert.equal(after.approvedBy, null);

    pass("TX-013: ApprovedBy remains null");

    assert.equal(after.approvedAt, null);

    pass("TX-013: ApprovedAt remains null");

    assert.deepEqual(after.createdAt, before.createdAt);

    pass("TX-013: CreatedAt preserved");

    assert.deepEqual(after.updatedAt, before.updatedAt);

    pass("TX-013: UpdatedAt preserved");

    assert.equal(after.__v, before.__v);

    pass("TX-013: Document version preserved");

    assert.equal(after.proposedBy, ownerId);

    passIdentity("Proposer attribution preserved after rollback");

    const finalEventCount = await GovernanceEvent.countDocuments({
      decisionId: decision._id,
    });

    assert.equal(finalEventCount, 0);

    pass("TX-013: No governance event persisted");

    assert.deepEqual(after, before);

    pass("TX-013: Complete decision preserved");

    console.log("");
    console.log("TX-012: PASSED");
    console.log("TX-013: PASSED");
    assert.equal(passed, 13);
    assert.equal(identityPassed, 5);
    console.log(`Original checks: ${passed}/13`);
    console.log(`Identity checks: ${identityPassed}/5`);
    console.log("Rollback verification: SUCCESS");
    console.log(`Evidence Decision ID: ${decisionId}`);
  } finally {
    governanceEventRepository.create = originalCreate;

    invalidateAuthorizationContext(context);
  }
}

verifyGovernanceRollback()
  .catch(() => {
    console.error("Rollback verification: FAILED");

    console.error(`Completed checks: ${passed}/13`);

    console.error(`Completed identity checks: ${identityPassed}/5`);

    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
