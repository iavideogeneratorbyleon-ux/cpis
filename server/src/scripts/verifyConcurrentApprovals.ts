import dotenv from "dotenv";
import mongoose from "mongoose";
import assert from "node:assert/strict";

import { connectDatabase } from "../config/database.js";

import { ProjectDecision } from "../models/projectDecision.model.js";
import { GovernanceEvent } from "../models/governanceEvent.model.js";

dotenv.config();

const BASE_URL = "http://127.0.0.1:3000";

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

async function verifyConcurrentApprovals() {
  const ownerKey = process.env.CPIS_OWNER_API_KEY;
  const ownerId = process.env.CPIS_OWNER_ID?.trim();

  assert.ok(ownerKey);
  assert.match(ownerKey, /^[a-f0-9]{64}$/);
  assert.ok(ownerId);

  await connectDatabase();

  assert.equal(mongoose.connection.name, "cpis");

  const healthResponse = await fetch(`${BASE_URL}/api/health`, {
    signal: AbortSignal.timeout(10000),
  });

  assert.equal(healthResponse.status, 200);

  pass("CPIS API is healthy");

  const createResponse = await fetch(`${BASE_URL}/api/decisions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-cpis-owner-key": ownerKey,
    },
    body: JSON.stringify({
      project: "cpis-test",
      module: "governance",
      title: "Concurrent approval test",
      description:
        "Verify concurrent approval requests do not duplicate governance events.",
      rationale: "Validate transactional concurrency protection.",
      category: "security",
      impact: "high",
      source: "CPIS MB-005 Concurrency Test",
      tags: ["test", "governance", "concurrency", "cpis-chg-002"],
    }),
    signal: AbortSignal.timeout(15000),
  });

  assert.equal(createResponse.status, 201);

  const created = await createResponse.json();

  assert.equal(created.success, true);
  assert.equal(created.data.status, "proposed");

  const decisionId = created.data._id;

  assert.match(decisionId, /^[a-f0-9]{24}$/);

  console.log(`Test Decision ID: ${decisionId}`);

  pass("Isolated test decision created");

  assert.equal(created.data.proposedBy, ownerId);

  passIdentity("Creation response has authenticated proposer");

  const before = await ProjectDecision.findById(decisionId).lean().exec();

  assert.ok(before);
  assert.equal(before.status, "proposed");
  assert.equal(before.approvedAt, null);
  assert.equal(before.approvedBy, null);

  pass("Initial decision is proposed");

  assert.equal(before.proposedBy, ownerId);

  passIdentity("Persisted proposer matches authenticated owner");

  const initialEventCount = await GovernanceEvent.countDocuments({
    decisionId,
  });

  assert.equal(initialEventCount, 0);

  pass("No initial governance events");

  async function sendApproval(label: string) {
    const response = await fetch(
      `${BASE_URL}/api/decisions/${decisionId}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-cpis-owner-key": ownerKey!,
        },
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(30000),
      }
    );

    const body = await response.json();

    return {
      label,
      status: response.status,
      body,
    };
  }

  console.log("Dispatching two concurrent requests");

  const results = await Promise.allSettled([
    sendApproval("A"),
    sendApproval("B"),
  ]);

  const [resultA, resultB] = results;

  assert.equal(resultA.status, "fulfilled");
  assert.equal(resultB.status, "fulfilled");

  if (resultA.status !== "fulfilled" || resultB.status !== "fulfilled") {
    throw new Error("Concurrent requests incomplete");
  }

  const responses = [resultA.value, resultB.value];

  for (const response of responses) {
    console.log(`Request ${response.label}: HTTP ${response.status}`);
  }

  pass("Both concurrent requests completed");

  const statuses = responses
    .map((response) => response.status)
    .sort((a, b) => a - b);

  assert.deepEqual(statuses, [200, 409]);

  pass("Exactly one approval succeeded");

  const winner = responses.find((response) => response.status === 200);

  const loser = responses.find((response) => response.status === 409);

  assert.ok(winner);
  assert.ok(loser);

  assert.equal(winner.body.success, true);
  assert.equal(winner.body.data._id, decisionId);
  assert.equal(winner.body.data.status, "approved");
  assert.equal(winner.body.data.approvedBy, ownerId);
  assert.ok(winner.body.data.approvedAt);

  pass("Successful approval response is valid");

  assert.equal(winner.body.data.proposedBy, ownerId);

  passIdentity("Winning approval preserves proposer attribution");

  assert.equal(loser.body.success, false);

  assert.ok(
    ["INVALID_DECISION_TRANSITION", "DECISION_STATE_CONFLICT"].includes(
      loser.body.code
    )
  );

  pass("Second approval rejected with valid conflict");

  const after = await ProjectDecision.findById(decisionId).lean().exec();

  assert.ok(after);
  assert.equal(after.status, "approved");
  assert.equal(after.approvedBy, ownerId);
  assert.ok(after.approvedAt);

  pass("Final decision is approved");

  assert.equal(after.proposedBy, ownerId);
  assert.equal(after.proposedBy, before.proposedBy);

  passIdentity("Concurrent approvals preserve persisted proposer");

  assert.equal(after.approvedAt.toISOString(), winner.body.data.approvedAt);

  assert.equal(after.updatedAt.toISOString(), winner.body.data.updatedAt);

  assert.deepEqual(after.createdAt, before.createdAt);
  assert.equal(after.__v, before.__v);

  pass("Winning approval metadata preserved");

  const events = await GovernanceEvent.find({ decisionId }).lean().exec();

  assert.equal(events.length, 1);

  pass("Exactly one governance event persisted");

  const event = events[0]!;

  assert.equal(event.decisionId.toString(), decisionId);
  assert.equal(event.project, after.project);
  assert.equal(event.action, "decision_approved");
  assert.equal(event.fromStatus, "proposed");
  assert.equal(event.toStatus, "approved");
  assert.equal(event.actorId, ownerId);

  pass("Governance event data is valid");

  assert.equal(event.occurredAt.toISOString(), after.approvedAt.toISOString());

  pass("Governance event timestamp matches approval");

  console.log("");
  console.log("TX-014: PASSED");
  assert.equal(passed, 13);
  assert.equal(identityPassed, 4);
  console.log(`Original checks: ${passed}/13`);
  console.log(`Identity checks: ${identityPassed}/4`);
  console.log("Concurrency verification: SUCCESS");
  console.log(`Evidence Decision ID: ${decisionId}`);
  console.log(`Evidence Event ID: ${event._id}`);
}

verifyConcurrentApprovals()
  .catch(() => {
    console.error("Concurrency verification: FAILED");
    console.error(`Completed checks: ${passed}/13`);
    console.error(`Completed identity checks: ${identityPassed}/4`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
