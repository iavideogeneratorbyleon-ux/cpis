import { withOfflineIdentitySecurity } from "./verifyIdentitySecurity.js";
import assert from "node:assert/strict";

import mongoose from "mongoose";

import { projectDecisionService } from "../services/projectDecision.service.js";

import { projectDecisionRepository } from "../repositories/projectDecision.repository.js";

import { governanceEventRepository } from "../repositories/governanceEvent.repository.js";

import type { CreateProjectDecisionInput } from "../types/projectDecision.types.js";

import { AppError } from "../utils/appError.js";

import {
  authenticateOwner,
  resolveTrustedIdentity,
  invalidateAuthorizationContext,
} from "../governance/identityContext.js";

import {
  roleHasPermission,
  identityHasPermission,
} from "../governance/permissionRegistry.js";

import { authorizationPolicy } from "../governance/authorization.policy.js";

import type {
  ActorIdentity,
  AuthorizationContext,
  Permission,
  Role,
} from "../types/identity.types.js";

import { EventEmitter } from "node:events";

import type { Request, Response, NextFunction } from "express";

import { ownerAuthorizationMiddleware } from "../middleware/ownerAuthorization.middleware.js";

const TEST_OWNER_ID = "cpis-test-owner";
const TEST_OWNER_KEY = "a".repeat(64);
const INVALID_OWNER_KEY = "b".repeat(64);

const EXPECTED_CHECKS = 69;

let passed = 0;

function pass(message: string): void {
  passed++;
  console.log(`PASS: ${message}`);
}

function expectAppError(
  operation: () => unknown,
  statusCode: number,
  code: string
): void {
  assert.throws(
    operation,
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === statusCode &&
      error.code === code
  );
}

function restoreEnvironment(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

async function verifyHttpContextLifecycle(): Promise<void> {
  async function invokeMiddleware(credential: string | undefined) {
    const emitter = new EventEmitter();

    const locals: Record<string, unknown> = {};

    const request = {
      get(name: string) {
        assert.equal(name, "x-cpis-owner-key");

        return credential;
      },
    } as unknown as Request;

    const response = Object.assign(emitter, {
      locals,
    }) as unknown as Response;

    const nextCalls: unknown[] = [];

    const next: NextFunction = (error?: unknown) => {
      nextCalls.push(error);
    };

    await ownerAuthorizationMiddleware(request, response, next);

    return {
      emitter,
      locals,
      nextCalls,
    };
  }

  const requests: Awaited<ReturnType<typeof invokeMiddleware>>[] = [];

  try {
    console.log("\nDET-09: HTTP Context Initialization");

    const finished = await invokeMiddleware(TEST_OWNER_KEY);
    requests.push(finished);

    assert.deepEqual(finished.nextCalls, [undefined]);

    pass("Authenticated request continues exactly once");

    const finishContext = finished.locals
      .authorizationContext as AuthorizationContext;

    const finishIdentity = resolveTrustedIdentity(finishContext);

    assert.ok(finishIdentity);

    assert.equal(finishIdentity.actorId, TEST_OWNER_ID);

    assert.equal(finished.locals.ownerId, TEST_OWNER_ID);

    assert.equal(
      authorizationPolicy.can(finishContext, "decision:approve"),
      true
    );

    pass("Trusted identity and context available to controller");

    const closed = await invokeMiddleware(TEST_OWNER_KEY);
    requests.push(closed);

    assert.deepEqual(closed.nextCalls, [undefined]);

    const closeContext = closed.locals
      .authorizationContext as AuthorizationContext;

    assert.ok(resolveTrustedIdentity(closeContext));

    assert.notEqual(finishContext, closeContext);

    assert.equal(finished.emitter.listenerCount("finish"), 1);

    assert.equal(finished.emitter.listenerCount("close"), 1);

    assert.equal(closed.emitter.listenerCount("finish"), 1);

    assert.equal(closed.emitter.listenerCount("close"), 1);

    pass("Independent request contexts and cleanup listeners created");

    console.log("\nDET-10: Response Finish Cleanup");

    finished.emitter.emit("finish");

    assert.equal(resolveTrustedIdentity(finishContext), undefined);

    expectAppError(
      () =>
        authorizationPolicy.assertPermission(finishContext, "decision:read"),
      401,
      "OWNER_UNAUTHORIZED"
    );

    pass("Finish invalidates authorization context");

    assert.equal(Object.hasOwn(finished.locals, "authorizationContext"), false);

    assert.equal(Object.hasOwn(finished.locals, "ownerId"), false);

    pass("Finish removes authorization references");

    assert.equal(finished.emitter.listenerCount("finish"), 0);

    assert.equal(finished.emitter.listenerCount("close"), 0);

    finished.emitter.emit("close");

    assert.deepEqual(finished.nextCalls, [undefined]);

    assert.ok(resolveTrustedIdentity(closeContext));

    pass("Finish removes listeners and preserves independent request");

    console.log("\nDET-11: Response Close Cleanup");

    closed.emitter.emit("close");

    assert.equal(resolveTrustedIdentity(closeContext), undefined);

    expectAppError(
      () =>
        authorizationPolicy.assertPermission(closeContext, "decision:approve"),
      401,
      "OWNER_UNAUTHORIZED"
    );

    pass("Close invalidates authorization context");

    assert.equal(Object.hasOwn(closed.locals, "authorizationContext"), false);

    assert.equal(Object.hasOwn(closed.locals, "ownerId"), false);

    pass("Close removes authorization references");

    assert.equal(closed.emitter.listenerCount("finish"), 0);

    assert.equal(closed.emitter.listenerCount("close"), 0);

    closed.emitter.emit("finish");

    assert.deepEqual(closed.nextCalls, [undefined]);

    pass("Close removes listeners without duplicate continuation");

    console.log("\nDET-12: HTTP Authentication Rejection");

    const invalidCredentials: ReadonlyArray<
      readonly [string, string | undefined]
    > = [
      ["missing", undefined],
      ["incorrect", INVALID_OWNER_KEY],
      ["malformed", "invalid-format"],
    ];

    for (const [label, credential] of invalidCredentials) {
      const rejected = await invokeMiddleware(credential);
      requests.push(rejected);

      assert.equal(rejected.nextCalls.length, 1);

      const error = rejected.nextCalls[0];

      assert.ok(error instanceof AppError);

      assert.equal(error.statusCode, 401);

      assert.equal(error.code, "OWNER_UNAUTHORIZED");

      assert.deepEqual(Reflect.ownKeys(rejected.locals), []);

      assert.equal(rejected.emitter.listenerCount("finish"), 0);

      assert.equal(rejected.emitter.listenerCount("close"), 0);

      pass(`Middleware rejects ${label} credential without context issuance`);
    }
  } finally {
    for (const request of requests) {
      const context = request.locals.authorizationContext as
        | AuthorizationContext
        | undefined;

      if (context) {
        invalidateAuthorizationContext(context);
      }

      request.emitter.removeAllListeners();

      delete request.locals.authorizationContext;
      delete request.locals.ownerId;
    }
  }
}

async function verifyDirectServiceAuthorization(
  invalidatedContext: AuthorizationContext
): Promise<void> {
  const originalCreate = projectDecisionRepository.create;

  const originalFindById = projectDecisionRepository.findById;

  const originalFindAll = projectDecisionRepository.findAll;

  const originalApprove = projectDecisionRepository.approve;

  const originalEventCreate = governanceEventRepository.create;

  const originalStartSession = mongoose.startSession;

  let persistenceCalls = 0;

  const blockPersistence = async (): Promise<never> => {
    persistenceCalls++;

    throw new Error("UNEXPECTED_PERSISTENCE_ACCESS");
  };

  const testDecision: CreateProjectDecisionInput = {
    project: "cpis-test",
    module: "governance",
    title: "Direct authorization test",
    description: "Verify service authorization enforcement.",
    rationale: "Prevent unauthorized persistence access.",
    category: "security",
    impact: "high",
    source: "CPIS MB-007 Deterministic Test",
    tags: ["test", "identity", "authorization"],
  };

  const testDecisionId = "000000000000000000000001";

  const invalidContexts: ReadonlyArray<readonly [string, unknown]> = [
    ["missing", undefined],
    [
      "fabricated",
      {
        actorId: TEST_OWNER_ID,
        actorType: "human",
        roles: ["project_owner"],
        status: "active",
      },
    ],
    ["invalidated", invalidatedContext],
  ];

  try {
    projectDecisionRepository.create = blockPersistence;

    projectDecisionRepository.findById = blockPersistence;

    projectDecisionRepository.findAll = blockPersistence;

    projectDecisionRepository.approve = blockPersistence;

    governanceEventRepository.create = blockPersistence;

    mongoose.startSession = blockPersistence;

    console.log("\nDET-07: Direct Service Authorization");

    for (const [label, invalidContext] of invalidContexts) {
      const context = invalidContext as AuthorizationContext;

      const operations: ReadonlyArray<
        readonly [string, () => Promise<unknown>]
      > = [
        [
          "createDecision",
          () => projectDecisionService.createDecision(testDecision, context),
        ],
        [
          "getDecisionById",
          () => projectDecisionService.getDecisionById(testDecisionId, context),
        ],
        ["getDecisions", () => projectDecisionService.getDecisions(context)],
        [
          "approveDecision",
          () => projectDecisionService.approveDecision(testDecisionId, context),
        ],
      ];

      for (const [name, operation] of operations) {
        await assert.rejects(
          operation,
          (error: unknown) =>
            error instanceof AppError &&
            error.statusCode === 401 &&
            error.code === "OWNER_UNAUTHORIZED"
        );

        assert.equal(persistenceCalls, 0);

        pass(`${name} rejects ${label} context before persistence`);
      }
    }

    console.log("\nDET-08: Persistence Access Prevention");

    assert.equal(persistenceCalls, 0);

    pass("No repository or transaction entry point reached");
  } finally {
    projectDecisionRepository.create = originalCreate;

    projectDecisionRepository.findById = originalFindById;

    projectDecisionRepository.findAll = originalFindAll;

    projectDecisionRepository.approve = originalApprove;

    governanceEventRepository.create = originalEventCreate;

    mongoose.startSession = originalStartSession;
  }
}

async function verifyIdentityAuthorization(): Promise<void> {
  const originalOwnerId = process.env.CPIS_OWNER_ID;

  const originalOwnerKey = process.env.CPIS_OWNER_API_KEY;

  const contexts: AuthorizationContext[] = [];

  try {
    process.env.CPIS_OWNER_ID = TEST_OWNER_ID;
    process.env.CPIS_OWNER_API_KEY = TEST_OWNER_KEY;

    console.log("\nDET-01: Owner Authentication");

    const context = await authenticateOwner(TEST_OWNER_KEY);
    contexts.push(context);

    assert.ok(context);
    pass("Valid owner credential accepted");

    await assert.rejects(() => authenticateOwner(undefined), (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === "OWNER_UNAUTHORIZED");
    pass("Missing credential rejected");

    await assert.rejects(() => authenticateOwner(INVALID_OWNER_KEY), (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === "OWNER_UNAUTHORIZED");
    pass("Incorrect credential rejected");

    await assert.rejects(() => authenticateOwner("invalid-format"), (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === "OWNER_UNAUTHORIZED");
    pass("Malformed credential rejected");

    await assert.rejects(() => authenticateOwner(TEST_OWNER_KEY.toUpperCase()), (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === "OWNER_UNAUTHORIZED");
    pass("Uppercase credential rejected");

    delete process.env.CPIS_OWNER_API_KEY;

    await assert.rejects(() => authenticateOwner(TEST_OWNER_KEY), (error: unknown) =>
      error instanceof AppError && error.statusCode === 503 && error.code === "OWNER_AUTH_NOT_CONFIGURED");
    pass("Missing server credential rejected");

    process.env.CPIS_OWNER_API_KEY = "invalid";

    await assert.rejects(() => authenticateOwner(TEST_OWNER_KEY), (error: unknown) =>
      error instanceof AppError && error.statusCode === 503 && error.code === "OWNER_AUTH_NOT_CONFIGURED");
    pass("Malformed server credential rejected");

    process.env.CPIS_OWNER_API_KEY = TEST_OWNER_KEY;
    process.env.CPIS_OWNER_ID = " ";

    await assert.rejects(() => authenticateOwner(TEST_OWNER_KEY), (error: unknown) =>
      error instanceof AppError && error.statusCode === 503 && error.code === "OWNER_AUTH_NOT_CONFIGURED");
    pass("Invalid owner identity configuration rejected");

    process.env.CPIS_OWNER_ID = TEST_OWNER_ID;

    console.log("\nDET-02: Trusted Identity Context");

    const identity = resolveTrustedIdentity(context);

    assert.ok(identity);
    pass("Authentic context resolved");

    assert.equal(identity.actorId, TEST_OWNER_ID);
    pass("Authenticated actor identifier preserved");

    assert.equal(identity.actorType, "human");
    pass("Authenticated actor type is human");

    assert.deepEqual(identity.roles, ["project_owner"]);
    pass("Owner role assigned by trusted mechanism");

    assert.equal(identity.status, "active");
    pass("Authenticated identity is active");

    assert.ok(Object.isFrozen(context));
    pass("Authorization context is frozen");

    assert.ok(Object.isFrozen(identity));
    pass("Resolved identity is frozen");

    assert.ok(Object.isFrozen(identity.roles));
    pass("Role assignments are frozen");

    assert.deepEqual(Reflect.ownKeys(context), []);
    pass("Context contains no exposed identity or credential");

    console.log("\nDET-03: Role & Permission Matrix");

    const matrix: ReadonlyArray<readonly [Role, Permission, boolean]> = [
      ["project_owner", "decision:read", true],
      ["project_owner", "decision:create", true],
      ["project_owner", "decision:approve", true],

      ["decision_contributor", "decision:read", true],
      ["decision_contributor", "decision:create", true],
      ["decision_contributor", "decision:approve", false],

      ["decision_observer", "decision:read", true],
      ["decision_observer", "decision:create", false],
      ["decision_observer", "decision:approve", false],
    ];

    for (const [role, permission, expected] of matrix) {
      assert.equal(roleHasPermission(role, permission), expected);

      const testIdentity: ActorIdentity = {
        actorId: "synthetic-policy-identity",
        actorType: "human",
        roles: [role],
        status: "active",
      };

      assert.equal(identityHasPermission(testIdentity, permission), expected);

      pass(`${role} / ${permission}: ${expected ? "ALLOW" : "DENY"}`);
    }

    console.log("\nDET-04: Default Deny");

    assert.equal(roleHasPermission("unknown_role", "decision:read"), false);
    pass("Unknown role rejected");

    assert.equal(roleHasPermission("project_owner", "decision:delete"), false);
    pass("Unknown permission rejected");

    assert.equal(roleHasPermission("project_owner", "*"), false);
    pass("Wildcard permission rejected");

    assert.equal(
      identityHasPermission(
        { ...identity, status: "inactive" },
        "decision:read"
      ),
      false
    );
    pass("Inactive identity rejected");

    assert.equal(
      identityHasPermission({ ...identity, roles: [] }, "decision:read"),
      false
    );
    pass("Identity without roles rejected");

    assert.equal(
      identityHasPermission(
        {
          ...identity,
          roles: ["project_owner", "unknown_role"] as Role[],
        },
        "decision:approve"
      ),
      false
    );
    pass("Identity containing unknown role rejected");

    assert.equal(identityHasPermission(identity, "unknown:operation"), false);
    pass("Unregistered operation rejected");

    console.log("\nDET-05: Authorization Enforcement");

    for (const permission of [
      "decision:read",
      "decision:create",
      "decision:approve",
    ] as const) {
      assert.equal(authorizationPolicy.can(context, permission), true);

      assert.equal(
        authorizationPolicy.assertPermission(context, permission).actorId,
        TEST_OWNER_ID
      );

      pass(`Trusted owner authorized for ${permission}`);
    }

    const fabricatedContext = {
      actorId: TEST_OWNER_ID,
      roles: ["project_owner"],
      status: "active",
    };

    assert.equal(
      authorizationPolicy.can(fabricatedContext, "decision:approve"),
      false
    );

    expectAppError(
      () =>
        authorizationPolicy.assertPermission(
          fabricatedContext,
          "decision:approve"
        ),
      401,
      "OWNER_UNAUTHORIZED"
    );
    pass("Fabricated owner context rejected");

    const copiedContext = { ...context };

    assert.equal(
      authorizationPolicy.can(copiedContext, "decision:approve"),
      false
    );

    expectAppError(
      () =>
        authorizationPolicy.assertPermission(copiedContext, "decision:approve"),
      401,
      "OWNER_UNAUTHORIZED"
    );
    pass("Copied authorization context rejected");

    expectAppError(
      () => authorizationPolicy.assertPermission(undefined, "decision:read"),
      401,
      "OWNER_UNAUTHORIZED"
    );
    pass("Missing authorization context rejected");

    expectAppError(
      () =>
        authorizationPolicy.assertPermission(
          context,
          "decision:delete" as Permission
        ),
      403,
      "PERMISSION_DENIED"
    );
    pass("Trusted identity denied unknown permission");

    console.log("\nDET-06: Context Lifecycle");

    const secondContext = await authenticateOwner(TEST_OWNER_KEY);

    contexts.push(secondContext);

    assert.notEqual(context, secondContext);

    assert.ok(resolveTrustedIdentity(secondContext));
    pass("Independent authorization contexts issued");

    invalidateAuthorizationContext(context);

    assert.equal(resolveTrustedIdentity(context), undefined);
    pass("Invalidated context no longer resolves");

    expectAppError(
      () => authorizationPolicy.assertPermission(context, "decision:approve"),
      401,
      "OWNER_UNAUTHORIZED"
    );
    pass("Invalidated context cannot authorize operations");

    assert.equal(
      authorizationPolicy.can(secondContext, "decision:approve"),
      true
    );
    pass("Independent context remains valid");

    assert.equal(passed, 44);

    await verifyDirectServiceAuthorization(context);

    assert.equal(passed, 57);

    await verifyHttpContextLifecycle();

    assert.equal(passed, EXPECTED_CHECKS);

    console.log("\nIdentity authorization verification: SUCCESS");
    console.log(`Checks: ${passed}/${EXPECTED_CHECKS}`);
  } finally {
    for (const context of contexts) {
      invalidateAuthorizationContext(context);
    }

    restoreEnvironment("CPIS_OWNER_ID", originalOwnerId);

    restoreEnvironment("CPIS_OWNER_API_KEY", originalOwnerKey);
  }
}

withOfflineIdentitySecurity(verifyIdentityAuthorization).catch(() => {
  console.error("\nIdentity authorization verification: FAILED");

  console.error(`Completed checks: ${passed}/${EXPECTED_CHECKS}`);

  process.exitCode = 1;
});
