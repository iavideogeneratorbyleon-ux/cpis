import { withOfflineIdentitySecurity } from "./verifyIdentitySecurity.js";
import assert from "node:assert/strict";

import { AppError } from "../utils/appError.js";

import {
  authenticateOwner,
  resolveTrustedIdentity,
  resolveTrustedScopeGrants,
  invalidateAuthorizationContext,
} from "../governance/identityContext.js";

import {
  isValidScopeName,
  isValidResourceScope,
  isValidScopeGrant,
  isValidScopeGrants,
  scopeGrantsAllowResource,
} from "../governance/scopeRegistry.js";

import { scopeAuthorizationPolicy } from "../governance/scopeAuthorization.policy.js";

import {
  buildScopeQuery,
  buildDecisionFilterQuery,
  buildScopedDecisionQuery,
} from "../repositories/projectDecisionScope.query.js";

import type { AuthorizationContext } from "../types/identity.types.js";

import type { ScopeGrants, ResourceScope } from "../types/scope.types.js";

import type { ProjectDecisionFilters } from "../types/projectDecision.types.js";

import mongoose, { Types } from "mongoose";

import type { ClientSession } from "mongoose";

import { projectDecisionService } from "../services/projectDecision.service.js";

import { projectDecisionRepository } from "../repositories/projectDecision.repository.js";

import { governanceEventRepository } from "../repositories/governanceEvent.repository.js";

import type { CreateProjectDecisionInput } from "../types/projectDecision.types.js";

const TEST_OWNER_ID = "cpis-scope-test-owner";
const TEST_OWNER_KEY = "a".repeat(64);
const INVALID_OWNER_KEY = "b".repeat(64);

const GLOBAL_GRANTS: ScopeGrants = [{ level: "global" }];

const PROJECT_GRANTS: ScopeGrants = [
  {
    level: "project",
    project: "cpis",
  },
];

const MODULE_GRANTS: ScopeGrants = [
  {
    level: "module",
    project: "cpis",
    module: "governance",
  },
];

const MULTIPLE_GRANTS: ScopeGrants = [
  {
    level: "module",
    project: "cpis",
    module: "governance",
  },
  {
    level: "module",
    project: "cempai.ai",
    module: "studio-lite",
  },
];

const GOVERNANCE_RESOURCE: ResourceScope = {
  project: "cpis",
  module: "governance",
};

const MEMORY_RESOURCE: ResourceScope = {
  project: "cpis",
  module: "memory",
};

const STUDIO_RESOURCE: ResourceScope = {
  project: "cempai.ai",
  module: "studio-lite",
};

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

async function verifyTrustedScopeAssignment(): Promise<void> {
  console.log("\nSV-01: Trusted Scope Assignment");

  const first = await authenticateOwner(TEST_OWNER_KEY);
  const second = await authenticateOwner(TEST_OWNER_KEY);

  try {
    assert.equal(resolveTrustedIdentity(first)?.actorId, TEST_OWNER_ID);

    pass("Trusted owner identity resolved");

    const grants = resolveTrustedScopeGrants(first);

    assert.deepEqual(grants, GLOBAL_GRANTS);

    pass("Explicit global scope assigned");

    assert.ok(grants);
    assert.equal(Object.isFrozen(grants), true);

    pass("Scope assignment array is frozen");

    assert.equal(Object.isFrozen(grants[0]), true);

    pass("Individual scope grant is frozen");

    assert.equal(Reflect.set(grants[0], "level", "project"), false);

    pass("Scope grant mutation rejected");

    assert.equal(
      Reflect.set(grants, "0", {
        level: "project",
        project: "unauthorized",
      }),
      false
    );

    pass("Scope assignment replacement rejected");

    assert.notEqual(first, second);

    pass("Authentication creates independent contexts");

    assert.deepEqual(resolveTrustedScopeGrants(second), GLOBAL_GRANTS);

    pass("Second context receives explicit global scope");

    invalidateAuthorizationContext(first);

    assert.equal(resolveTrustedIdentity(first), undefined);

    pass("Invalidation removes trusted identity");

    assert.equal(resolveTrustedScopeGrants(first), undefined);

    pass("Invalidation removes trusted scopes");

    assert.deepEqual(resolveTrustedScopeGrants(second), GLOBAL_GRANTS);

    pass("Invalidation preserves independent contexts");
  } finally {
    invalidateAuthorizationContext(first);
    invalidateAuthorizationContext(second);
  }
}

function verifyScopeMatrix(): void {
  console.log("\nSV-02: Scope Authorization Matrix");

  const matrix: {
    name: string;
    grants: unknown;
    resource: unknown;
    expected: boolean;
  }[] = [
    {
      name: "Global scope permits valid resource",
      grants: GLOBAL_GRANTS,
      resource: GOVERNANCE_RESOURCE,
      expected: true,
    },
    {
      name: "Global scope permits another project",
      grants: GLOBAL_GRANTS,
      resource: STUDIO_RESOURCE,
      expected: true,
    },
    {
      name: "Project scope permits matching project",
      grants: PROJECT_GRANTS,
      resource: GOVERNANCE_RESOURCE,
      expected: true,
    },
    {
      name: "Project scope permits another module",
      grants: PROJECT_GRANTS,
      resource: MEMORY_RESOURCE,
      expected: true,
    },
    {
      name: "Project scope denies another project",
      grants: PROJECT_GRANTS,
      resource: STUDIO_RESOURCE,
      expected: false,
    },
    {
      name: "Module scope permits exact pair",
      grants: MODULE_GRANTS,
      resource: GOVERNANCE_RESOURCE,
      expected: true,
    },
    {
      name: "Module scope denies another module",
      grants: MODULE_GRANTS,
      resource: MEMORY_RESOURCE,
      expected: false,
    },
    {
      name: "Module scope denies another project",
      grants: MODULE_GRANTS,
      resource: {
        project: "cempai.ai",
        module: "governance",
      },
      expected: false,
    },
    {
      name: "Project comparison is case sensitive",
      grants: PROJECT_GRANTS,
      resource: {
        project: "CPIS",
        module: "governance",
      },
      expected: false,
    },
    {
      name: "Module comparison is case sensitive",
      grants: MODULE_GRANTS,
      resource: {
        project: "cpis",
        module: "Governance",
      },
      expected: false,
    },
    {
      name: "Global scope denies malformed resource",
      grants: GLOBAL_GRANTS,
      resource: {
        project: "",
        module: "governance",
      },
      expected: false,
    },
    {
      name: "Empty scope assignment denied",
      grants: [],
      resource: GOVERNANCE_RESOURCE,
      expected: false,
    },
  ];

  for (const entry of matrix) {
    assert.equal(
      scopeGrantsAllowResource(entry.grants, entry.resource),
      entry.expected,
      entry.name
    );

    pass(entry.name);
  }
}

function verifyMultipleScopeGrants(): void {
  console.log("\nSV-03: Multiple Scope Grants");

  assert.equal(
    scopeGrantsAllowResource(MULTIPLE_GRANTS, GOVERNANCE_RESOURCE),
    true
  );

  pass("First authorized pair permitted");

  assert.equal(
    scopeGrantsAllowResource(MULTIPLE_GRANTS, STUDIO_RESOURCE),
    true
  );

  pass("Second authorized pair permitted");

  assert.equal(
    scopeGrantsAllowResource(MULTIPLE_GRANTS, {
      project: "cpis",
      module: "studio-lite",
    }),
    false
  );

  pass("First cross-pair combination denied");

  assert.equal(
    scopeGrantsAllowResource(MULTIPLE_GRANTS, {
      project: "cempai.ai",
      module: "governance",
    }),
    false
  );

  pass("Second cross-pair combination denied");

  assert.equal(
    scopeGrantsAllowResource(
      [...GLOBAL_GRANTS, { level: "unknown" }],
      GOVERNANCE_RESOURCE
    ),
    false
  );

  pass("Invalid grant invalidates entire assignment");

  assert.equal(
    scopeGrantsAllowResource(
      [...PROJECT_GRANTS, ...MULTIPLE_GRANTS],
      MEMORY_RESOURCE
    ),
    true
  );

  pass("Project and module grants form a union");
}

function verifyScopedQueries(): void {
  console.log("\nSV-04: Scoped Query Construction");

  const globalQuery = buildScopeQuery(GLOBAL_GRANTS);

  assert.ok(Object.hasOwn(globalQuery, "$expr"));

  pass("Global query validates resource attributes");

  assert.notDeepEqual(globalQuery, {});

  pass("Global query is not unrestricted");

  assert.deepEqual(buildScopeQuery(PROJECT_GRANTS), {
    $and: [
      globalQuery,
      {
        $or: [{ project: "cpis" }],
      },
    ],
  });

  pass("Project query preserves project boundary");

  assert.deepEqual(buildScopeQuery(MODULE_GRANTS), {
    $and: [
      globalQuery,
      {
        $or: [
          {
            project: "cpis",
            module: "governance",
          },
        ],
      },
    ],
  });

  pass("Module query preserves exact resource pair");

  assert.deepEqual(buildScopeQuery(MULTIPLE_GRANTS), {
    $and: [
      globalQuery,
      {
        $or: [
          {
            project: "cpis",
            module: "governance",
          },
          {
            project: "cempai.ai",
            module: "studio-lite",
          },
        ],
      },
    ],
  });

  pass("Multiple scope queries preserve independent pairs");

  const filters: ProjectDecisionFilters = {
    project: "cpis",
    module: "governance",
    category: "security",
    status: "approved",
    impact: "high",
    tags: ["test", "scope"],
  };

  const expectedFilters = {
    project: "cpis",
    module: "governance",
    category: "security",
    status: "approved",
    impact: "high",
    tags: {
      $all: ["test", "scope"],
    },
  };

  assert.deepEqual(buildDecisionFilterQuery(filters), expectedFilters);

  pass("Existing filter contracts preserved");

  assert.deepEqual(buildScopedDecisionQuery(MODULE_GRANTS, filters), {
    $and: [buildScopeQuery(MODULE_GRANTS), expectedFilters],
  });

  pass("Requested filters intersect authorized scope");

  assert.deepEqual(
    buildScopedDecisionQuery(MODULE_GRANTS, { project: "unauthorized" }),
    {
      $and: [buildScopeQuery(MODULE_GRANTS), { project: "unauthorized" }],
    }
  );

  pass("Conflicting filter cannot replace scope restriction");

  assert.deepEqual(
    buildScopedDecisionQuery(MODULE_GRANTS),
    buildScopeQuery(MODULE_GRANTS)
  );

  pass("Empty filters preserve scope restriction");

  assert.deepEqual(buildDecisionFilterQuery({ tags: [] }), {});

  pass("Empty tags preserve existing filter behavior");

  const invalidFilters: unknown[] = [
    null,
    [],
    { project: { $ne: null } },
    { module: { $regex: ".*" } },
    { $or: [{}] },
    { category: null },
    { category: "unknown" },
    { status: { $ne: "proposed" } },
    { status: "APPROVED" },
    { impact: "critical" },
    { tags: "test" },
    { tags: [{ $ne: null }] },
    { tags: [""] },
    { tags: [" test "] },
    { tags: new Array(1) },
    { project: "*" },
    { module: " governance " },
    { unexpected: true },
  ];

  invalidFilters.forEach((filters, index) => {
    expectAppError(
      () => buildDecisionFilterQuery(filters as ProjectDecisionFilters),
      400,
      "INVALID_QUERY"
    );

    pass(`Invalid filter ${index + 1} rejected`);
  });

  expectAppError(() => buildScopeQuery([]), 403, "SCOPE_DENIED");

  pass("Empty scope query denied");

  expectAppError(
    () =>
      buildScopeQuery([...GLOBAL_GRANTS, { level: "project", project: "*" }]),
    403,
    "SCOPE_DENIED"
  );

  pass("Global grant cannot override invalid grant");
}

async function verifyInvalidContextsAndTampering(): Promise<void> {
  console.log("\nSV-06: Invalid Contexts & Tampering");

  const invalidNames: unknown[] = [
    undefined,
    null,
    123,
    {},
    [],
    "",
    " ",
    " cpis",
    "cpis ",
    "*",
    "cpis*",
    "\u00A0cpis",
  ];

  invalidNames.forEach((value, index) => {
    assert.equal(isValidScopeName(value), false);

    pass(`Invalid scope name ${index + 1} rejected`);
  });

  assert.equal(isValidScopeName("cempai.ai"), true);

  pass("Valid project identifier accepted");

  const invalidGrants: unknown[] = [
    null,
    {},
    { level: "unknown" },
    { level: "global", project: "cpis" },
    { level: "project" },
    { level: "project", project: "*" },
    { level: "module", project: "cpis" },
    {
      level: "module",
      project: "cpis",
      module: "",
    },
    {
      level: "module",
      project: "cpis",
      module: ["governance"],
    },
  ];

  invalidGrants.forEach((grant, index) => {
    assert.equal(isValidScopeGrant(grant), false);

    pass(`Invalid scope grant ${index + 1} rejected`);
  });

  assert.equal(isValidScopeGrants(new Array(1)), false);

  pass("Sparse scope assignment rejected");

  assert.equal(
    isValidResourceScope({
      project: ["cpis"],
      module: "governance",
    }),
    false
  );

  pass("Array resource attribute rejected");

  assert.equal(
    isValidResourceScope({
      project: "cpis",
    }),
    false
  );

  pass("Missing resource attribute rejected");

  assert.equal(
    isValidResourceScope({
      project: "cpis",
      module: "*",
    }),
    false
  );

  pass("Wildcard resource attribute rejected");

  await assert.rejects(() => authenticateOwner(INVALID_OWNER_KEY), (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === "OWNER_UNAUTHORIZED");

  pass("Invalid credential cannot issue context");

  const context = await authenticateOwner(TEST_OWNER_KEY);

  try {
    const copiedContext = {
      ...context,
    } as AuthorizationContext;

    const fabricatedContext = {
      actorId: TEST_OWNER_ID,
      grants: GLOBAL_GRANTS,
    };

    const invalidContexts: unknown[] = [
      undefined,
      null,
      copiedContext,
      fabricatedContext,
    ];

    invalidContexts.forEach((invalid, index) => {
      assert.equal(resolveTrustedScopeGrants(invalid), undefined);

      assert.equal(
        scopeAuthorizationPolicy.can(invalid, GOVERNANCE_RESOURCE),
        false
      );

      expectAppError(
        () => scopeAuthorizationPolicy.requireGrants(invalid),
        401,
        "OWNER_UNAUTHORIZED"
      );

      expectAppError(
        () =>
          scopeAuthorizationPolicy.assertScope(invalid, GOVERNANCE_RESOURCE),
        401,
        "OWNER_UNAUTHORIZED"
      );

      pass(`Untrusted context ${index + 1} denied`);
    });

    assert.equal(
      scopeAuthorizationPolicy.can(context, GOVERNANCE_RESOURCE),
      true
    );

    pass("Trusted context permits valid resource");

    assert.doesNotThrow(() =>
      scopeAuthorizationPolicy.assertScope(context, STUDIO_RESOURCE)
    );

    pass("Explicit global scope permits another project");

    expectAppError(
      () =>
        scopeAuthorizationPolicy.assertScope(context, {
          project: "cpis",
          module: "*",
        }),
      403,
      "SCOPE_DENIED"
    );

    pass("Trusted context denies invalid resource");

    invalidateAuthorizationContext(context);

    assert.equal(
      scopeAuthorizationPolicy.can(context, GOVERNANCE_RESOURCE),
      false
    );

    expectAppError(
      () => scopeAuthorizationPolicy.requireGrants(context),
      401,
      "OWNER_UNAUTHORIZED"
    );

    pass("Invalidated context cannot authorize scope");
  } finally {
    invalidateAuthorizationContext(context);
  }
}

const EXPECTED_CHECKS = 122;

async function verifyControlledServiceIntegration(): Promise<void> {
  console.log("\nSV-05: Controlled Service Integration");

  const originalCreate = projectDecisionRepository.create;
  const originalFindById = projectDecisionRepository.findById;
  const originalFindAll = projectDecisionRepository.findAll;
  const originalApprove = projectDecisionRepository.approve;
  const originalEventCreate = governanceEventRepository.create;
  const originalStartSession = mongoose.startSession;

  const originalRequireGrants = scopeAuthorizationPolicy.requireGrants;

  const originalAssertScope = scopeAuthorizationPolicy.assertScope;

  const context = await authenticateOwner(TEST_OWNER_KEY);

  const testDecisionId = "000000000000000000000001";

  const testDecision: CreateProjectDecisionInput = {
    project: "cpis",
    module: "governance",
    title: "Controlled scope verification",
    description: "Verify service scope enforcement.",
    rationale: "Prevent unauthorized resource access.",
    category: "security",
    impact: "high",
    source: "CPIS MB-008 Deterministic Test",
    tags: ["test", "scope", "authorization"],
  };

  const calls: string[] = [];

  let scopeEvaluations = 0;

  let transactionActive = false;

  let activeGrants: ScopeGrants = MODULE_GRANTS;

  const blockPersistence = async (): Promise<never> => {
    calls.push("unexpected");

    throw new Error("UNEXPECTED_PERSISTENCE_ACCESS");
  };

  const expectServiceError = async (
    operation: () => Promise<unknown>,
    statusCode: number,
    code: string
  ): Promise<void> => {
    await assert.rejects(
      operation,
      (error: unknown) =>
        error instanceof AppError &&
        error.statusCode === statusCode &&
        error.code === code
    );
  };

  const resetCalls = (): void => {
    calls.length = 0;
  };

  const approvalTimestamp = new Date("2026-12-09T00:00:00.000Z");

  const proposedDecision = {
    ...testDecision,
    _id: new Types.ObjectId(testDecisionId),
    status: "proposed" as const,
    proposedBy: TEST_OWNER_ID,
    approvedAt: null,
    approvedBy: null,
    relatedDecisions: [],
    supersedes: null,
    createdAt: approvalTimestamp,
    updatedAt: approvalTimestamp,
  };

  const approvedDecision = {
    ...proposedDecision,
    status: "approved" as const,
    approvedAt: approvalTimestamp,
    approvedBy: TEST_OWNER_ID,
  };

  const mockSession = {
    inTransaction: () => transactionActive,

    withTransaction: async (operation: () => Promise<unknown>, options: unknown) => {
      assert.deepEqual(options, { readPreference: "primary", writeConcern: { w: "majority" } });
      calls.push("transaction");

      transactionActive = true;

      try {
        return await operation();
      } finally {
        transactionActive = false;
      }
    },

    endSession: async () => {
      calls.push("endSession");
    },
  } as unknown as ClientSession;

  try {
    projectDecisionRepository.create = blockPersistence;
    projectDecisionRepository.findById = blockPersistence;
    projectDecisionRepository.findAll = blockPersistence;
    projectDecisionRepository.approve = blockPersistence;
    governanceEventRepository.create = blockPersistence;
    mongoose.startSession = blockPersistence;

    // Test-only scope substitution.
    // Real identity validation remains active.
    scopeAuthorizationPolicy.requireGrants = (suppliedContext) => {
      originalRequireGrants(suppliedContext);

      assert.equal(suppliedContext, context);

      scopeEvaluations++;

      if (!isValidScopeGrants(activeGrants)) {
        throw new AppError("Scope denied", 403, "SCOPE_DENIED");
      }

      return activeGrants;
    };

    scopeAuthorizationPolicy.assertScope = (suppliedContext, resource) => {
      const grants = scopeAuthorizationPolicy.requireGrants(suppliedContext);

      if (!scopeGrantsAllowResource(grants, resource)) {
        throw new AppError("Scope denied", 403, "SCOPE_DENIED");
      }
    };

    // Simulate the new creation transaction separately from approval observations.
    mongoose.startSession = async () => ({
      withTransaction: async (callback: () => Promise<unknown>, options: unknown) => {
        assert.deepEqual(options, { readPreference: "primary", writeConcern: { w: "majority" } });
        return callback();
      },
      endSession: async () => {},
    } as ClientSession);

    // SVC-01: Authorized creation.
    projectDecisionRepository.create = async (data) => {
      calls.push("create");

      assert.equal(data.project, "cpis");
      assert.equal(data.module, "governance");
      assert.equal(data.proposedBy, TEST_OWNER_ID);

      return proposedDecision as unknown as Awaited<
        ReturnType<typeof originalCreate>
      >;
    };

    await projectDecisionService.createDecision(testDecision, context);

    mongoose.startSession = blockPersistence;
    assert.deepEqual(calls, ["create"]);

    pass("SVC-01: Authorized creation preserves identity and scope");

    // SVC-02 and SVC-03: Unauthorized creation.
    resetCalls();

    await expectServiceError(
      () =>
        projectDecisionService.createDecision(
          {
            ...testDecision,
            module: "memory",
          },
          context
        ),
      403,
      "SCOPE_DENIED"
    );

    pass("SVC-02: Creation outside module scope denied");

    assert.equal(calls.length, 0);

    pass("SVC-03: Unauthorized creation reaches no persistence");

    // SVC-04: Scoped individual retrieval.
    projectDecisionRepository.findById = async (id, grants, session) => {
      calls.push("findById");

      assert.equal(id, testDecisionId);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, undefined);

      return proposedDecision as unknown as Awaited<
        ReturnType<typeof originalFindById>
      >;
    };

    resetCalls();

    const retrieved = await projectDecisionService.getDecisionById(
      testDecisionId,
      context
    );

    assert.equal(String(retrieved._id), testDecisionId);

    assert.deepEqual(calls, ["findById"]);

    pass("SVC-04: Individual retrieval propagates authorized grants");

    // SVC-05: Scoped resource not found.
    projectDecisionRepository.findById = async (id, grants) => {
      calls.push("findById");

      assert.equal(id, testDecisionId);
      assert.deepEqual(grants, MODULE_GRANTS);

      return null;
    };

    resetCalls();

    await expectServiceError(
      () => projectDecisionService.getDecisionById(testDecisionId, context),
      404,
      "DECISION_NOT_FOUND"
    );

    assert.deepEqual(calls, ["findById"]);

    pass("SVC-05: Inaccessible resource returns not found");

    // SVC-06 and SVC-07: Scoped collection retrieval.
    const filters: ProjectDecisionFilters = {
      project: "cpis",
      status: "proposed",
    };

    const pagination = {
      page: 2,
      limit: 10,
    };

    projectDecisionRepository.findAll = async (
      grants,
      requestedFilters,
      requestedPagination
    ) => {
      calls.push("findAll");

      assert.deepEqual(grants, MODULE_GRANTS);
      assert.deepEqual(requestedFilters, filters);

      assert.deepEqual(requestedPagination, pagination);

      return {
        decisions: [],
        pagination: {
          page: 2,
          limit: 10,
          total: 0,
          totalPages: 0,
        },
      };
    };

    resetCalls();

    const listed = await projectDecisionService.getDecisions(
      context,
      filters,
      pagination
    );

    assert.deepEqual(calls, ["findAll"]);

    pass("SVC-06: Collection retrieval propagates grants and filters");

    assert.deepEqual(listed.pagination, {
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 0,
    });

    pass("SVC-07: Collection pagination contract preserved");

    // SVC-08: Scope validation before transaction.
    resetCalls();

    activeGrants = [];

    await expectServiceError(
      () => projectDecisionService.approveDecision(testDecisionId, context),
      403,
      "SCOPE_DENIED"
    );

    assert.equal(calls.length, 0);

    pass("SVC-08: Invalid scope denied before session creation");

    activeGrants = MODULE_GRANTS;

    // SVC-09 through SVC-11: Denied approval.
    mongoose.startSession = async () => {
      calls.push("startSession");

      return mockSession;
    };

    projectDecisionRepository.findById = async (id, grants, session) => {
      calls.push("findById");

      assert.equal(id, testDecisionId);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, mockSession);
      assert.equal(transactionActive, true);

      return null;
    };

    resetCalls();

    await expectServiceError(
      () => projectDecisionService.approveDecision(testDecisionId, context),
      404,
      "DECISION_NOT_FOUND"
    );

    assert.deepEqual(calls, [
      "startSession",
      "transaction",
      "findById",
      "endSession",
    ]);

    pass("SVC-09: Approval retrieves resource within scoped transaction");

    assert.equal(calls.includes("approve"), false);
    assert.equal(calls.includes("unexpected"), false);

    pass("SVC-10: Denied approval reaches no update");

    assert.equal(calls.includes("event"), false);

    pass("SVC-11: Denied approval creates no governance event");

    // SVC-12 and SVC-13: Authorized approval.
    projectDecisionRepository.findById = async (id, grants, session) => {
      calls.push("findById");

      assert.equal(id, testDecisionId);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, mockSession);
      assert.equal(transactionActive, true);

      return proposedDecision as unknown as Awaited<
        ReturnType<typeof originalFindById>
      >;
    };

    projectDecisionRepository.approve = async (
      id,
      actorId,
      grants,
      session
    ) => {
      calls.push("approve");

      assert.equal(id, testDecisionId);
      assert.equal(actorId, TEST_OWNER_ID);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, mockSession);
      assert.equal(transactionActive, true);

      return approvedDecision as unknown as Awaited<
        ReturnType<typeof originalApprove>
      >;
    };

    governanceEventRepository.create = async (event, session) => {
      calls.push("event");

      assert.equal(event.project, "cpis");

      assert.equal(String(event.decisionId), testDecisionId);

      assert.equal(event.action, "decision_approved");
      assert.equal(event.fromStatus, "proposed");
      assert.equal(event.toStatus, "approved");
      assert.equal(event.actorId, TEST_OWNER_ID);

      assert.deepEqual(event.occurredAt, approvalTimestamp);

      assert.equal(session, mockSession);
      assert.equal(transactionActive, true);

      return event as unknown as Awaited<
        ReturnType<typeof originalEventCreate>
      >;
    };

    resetCalls();

    scopeEvaluations = 0;

    const approved = await projectDecisionService.approveDecision(
      testDecisionId,
      context
    );

    assert.equal(approved.status, "approved");

    assert.deepEqual(calls, [
      "startSession",
      "transaction",
      "findById",
      "approve",
      "event",
      "endSession",
    ]);

    pass("SVC-12: Authorized approval propagates grants to update");

    assert.equal(approved.approvedBy, TEST_OWNER_ID);

    assert.deepEqual(approved.approvedAt, approvalTimestamp);

    pass("SVC-13: Approval preserves actor and transactional audit");

    assert.equal(scopeEvaluations, 2);

    pass("SVC-14A: Scope evaluated before and within transaction");

    // SVC-14B: Simulated transaction callback retry.
    const retrySession = {
      inTransaction: () => transactionActive,

      withTransaction: async (operation: () => Promise<unknown>, options: unknown) => {
        assert.deepEqual(options, { readPreference: "primary", writeConcern: { w: "majority" } });
        calls.push("transaction");

        transactionActive = true;

        try {
          await operation();

          calls.push("retry");

          activeGrants = [];

          return await operation();
        } finally {
          transactionActive = false;
        }
      },

      endSession: async () => {
        calls.push("endSession");
      },
    } as unknown as ClientSession;

    mongoose.startSession = async () => {
      calls.push("startSession");

      return retrySession;
    };

    projectDecisionRepository.findById = async (id, grants, session) => {
      calls.push("findById");

      assert.equal(id, testDecisionId);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, retrySession);

      return proposedDecision as unknown as Awaited<
        ReturnType<typeof originalFindById>
      >;
    };

    projectDecisionRepository.approve = async (
      id,
      actorId,
      grants,
      session
    ) => {
      calls.push("approve");

      assert.equal(id, testDecisionId);
      assert.equal(actorId, TEST_OWNER_ID);
      assert.deepEqual(grants, MODULE_GRANTS);
      assert.equal(session, retrySession);

      return approvedDecision as unknown as Awaited<
        ReturnType<typeof originalApprove>
      >;
    };

    governanceEventRepository.create = async (event, session) => {
      calls.push("event");

      assert.equal(event.actorId, TEST_OWNER_ID);
      assert.equal(session, retrySession);

      return event as unknown as Awaited<
        ReturnType<typeof originalEventCreate>
      >;
    };

    resetCalls();

    scopeEvaluations = 0;

    await expectServiceError(
      () => projectDecisionService.approveDecision(testDecisionId, context),
      403,
      "SCOPE_DENIED"
    );

    assert.equal(scopeEvaluations, 3);

    assert.deepEqual(calls, [
      "startSession",
      "transaction",
      "findById",
      "approve",
      "event",
      "retry",
      "endSession",
    ]);

    pass("SVC-14B: Retry reevaluates scope before persistence");

    assert.equal(transactionActive, false);

    assert.equal(calls.filter((call) => call === "endSession").length, 1);

    pass("SVC-15: Failed transaction releases session");

    activeGrants = MODULE_GRANTS;

    // SVC-16: Invalid contexts must not reach persistence.
    projectDecisionRepository.create = blockPersistence;
    projectDecisionRepository.findById = blockPersistence;
    projectDecisionRepository.findAll = blockPersistence;
    projectDecisionRepository.approve = blockPersistence;
    governanceEventRepository.create = blockPersistence;
    mongoose.startSession = blockPersistence;

    invalidateAuthorizationContext(context);

    const invalidContexts: ReadonlyArray<readonly [string, unknown]> = [
      ["missing", undefined],
      ["fabricated", { grants: GLOBAL_GRANTS }],
      ["invalidated", context],
    ];

    for (const [label, invalid] of invalidContexts) {
      const invalidContext = invalid as AuthorizationContext;

      const operations: ReadonlyArray<
        readonly [string, () => Promise<unknown>]
      > = [
        [
          "createDecision",
          () =>
            projectDecisionService.createDecision(testDecision, invalidContext),
        ],
        [
          "getDecisionById",
          () =>
            projectDecisionService.getDecisionById(
              testDecisionId,
              invalidContext
            ),
        ],
        [
          "getDecisions",
          () => projectDecisionService.getDecisions(invalidContext),
        ],
        [
          "approveDecision",
          () =>
            projectDecisionService.approveDecision(
              testDecisionId,
              invalidContext
            ),
        ],
      ];

      for (const [name, operation] of operations) {
        resetCalls();

        await expectServiceError(operation, 401, "OWNER_UNAUTHORIZED");

        assert.equal(calls.length, 0);

        pass(`SVC-16: ${name} denies ${label} context`);
      }
    }
  } finally {
    projectDecisionRepository.create = originalCreate;
    projectDecisionRepository.findById = originalFindById;
    projectDecisionRepository.findAll = originalFindAll;
    projectDecisionRepository.approve = originalApprove;
    governanceEventRepository.create = originalEventCreate;
    mongoose.startSession = originalStartSession;

    scopeAuthorizationPolicy.requireGrants = originalRequireGrants;

    scopeAuthorizationPolicy.assertScope = originalAssertScope;

    invalidateAuthorizationContext(context);
  }
}

async function main(): Promise<void> {
  const originalOwnerId = process.env.CPIS_OWNER_ID;

  const originalOwnerKey = process.env.CPIS_OWNER_API_KEY;

  try {
    process.env.CPIS_OWNER_ID = TEST_OWNER_ID;
    process.env.CPIS_OWNER_API_KEY = TEST_OWNER_KEY;

    await verifyTrustedScopeAssignment();
    verifyScopeMatrix();
    verifyMultipleScopeGrants();
    verifyScopedQueries();
    await verifyInvalidContextsAndTampering();
    await verifyControlledServiceIntegration();

    assert.equal(passed, EXPECTED_CHECKS);

    console.log(`\nScope verification: ${passed}/${EXPECTED_CHECKS} PASS`);
  } finally {
    restoreEnvironment("CPIS_OWNER_ID", originalOwnerId);

    restoreEnvironment("CPIS_OWNER_API_KEY", originalOwnerKey);
  }
}

withOfflineIdentitySecurity(main).catch((error: unknown) => {
  console.error("\nScope verification FAILED");
  console.error(error);
  process.exitCode = 1;
});
