import { withOfflineIdentitySecurity } from "./verifyIdentitySecurity.js";
import nodeAssert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mock } from "node:test";
import mongoose, { Types, type ClientSession } from "mongoose";

import { scopeAuthorizationPolicy } from "../governance/scopeAuthorization.policy.js";
import { ActionApproval } from "../models/actionApproval.model.js";
import { ActionApprovalEvent } from "../models/actionApprovalEvent.model.js";
import {
  actionApprovalRepository,
  type ActionApprovalTransitionInput,
} from "../repositories/actionApproval.repository.js";
import { actionApprovalEventRepository } from "../repositories/actionApprovalEvent.repository.js";
import { buildScopeQuery } from "../repositories/projectDecisionScope.query.js";
import { actionApprovalService } from "../services/actionApproval.service.js";
import type { CreateActionApprovalEventData } from "../types/actionApprovalEvent.types.js";
import type { ScopeGrants } from "../types/scope.types.js";

import {
  assertActionApprovalPermission,
  assertActionApprovalResourceAuthorization,
  type ActionApprovalOperation,
} from "../governance/actionApprovalAuthorization.policy.js";
import { authorizationPolicy } from "../governance/authorization.policy.js";
import { authenticateOwner, invalidateAuthorizationContext } from "../governance/identityContext.js";
import {
  isBsonCompatibleParameterKey,
  isWellFormedPersistentString,
} from "../governance/persistentData.policy.js";
import {
  isValidResourceScope,
  isValidScopeGrant,
  isValidScopeGrants,
  isValidScopeName,
  scopeGrantsAllowResource,
} from "../governance/scopeRegistry.js";
import { AppError } from "../utils/appError.js";

import { canTransitionActionApproval } from "../governance/actionApprovalTransition.policy.js";
import {
  createActionFingerprint,
  type ActionFingerprintInput,
} from "../governance/actionFingerprint.policy.js";
import {
  REGISTERED_ACTIONS,
  isRegisteredAction,
} from "../governance/actionRegistry.js";
import {
  identityHasPermission,
  isKnownPermission,
  isKnownRole,
  roleHasPermission,
} from "../governance/permissionRegistry.js";
import type { ActionApprovalData, ActionApprovalStatus } from "../types/actionApproval.types.js";
import type { ActorIdentity, AuthorizationContext, Permission, Role } from "../types/identity.types.js";

const MAX_PARAMETER_BYTES = 16 * 1024;
const MAX_PARAMETER_DEPTH = 8;

let totalGroups = 0;
let passedGroups = 0;
let failedGroups = 0;
let totalAssertions = 0;
let passedAssertions = 0;
let failedAssertions = 0;

const assert: typeof nodeAssert = new Proxy(nodeAssert, {
  get(target, key) {
    const method: unknown = Reflect.get(target, key);
    if (typeof method !== "function") return method;
    return (...args: unknown[]) => {
      totalAssertions++;
      try {
        const result: unknown = Reflect.apply(method, target, args);
        passedAssertions++;
        return result;
      } catch (error) {
        failedAssertions++;
        throw error;
      }
    };
  },
});

function check(label: string, fn: () => void): void {
  try {
    fn();
    console.log(`  PASS: ${label}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  FAIL: ${label} -> ${message}`);
    throw error;
  }
}

function runGroup(id: string, title: string, fn: () => void): void {
  totalGroups++;
  const assertionStart = totalAssertions;
  console.log(`\n[${id}] ${title}`);
  try {
    fn();
    passedGroups++;
    console.log(`PASS GROUP: ${id} (${totalAssertions - assertionStart} assertions)`);
  } catch (error) {
    failedGroups++;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`FAIL GROUP: ${id} -> ${message}`);
  }
}

function baseInput(overrides: Partial<ActionFingerprintInput> = {}): ActionFingerprintInput {
  return {
    action: "cpis.verification.noop",
    expiresAt: new Date("2026-12-31T23:59:59.000Z"),
    impact: "medium",
    module: "governance",
    parameters: { alpha: 1, beta: "ok" },
    project: "cpis",
    requestedBy: "cpis-test-owner",
    requestedByType: "human",
    ...overrides,
  };
}

// VER-D01 — Complete lifecycle transition matrix, including invalid states.
runGroup("VER-D01", "Complete lifecycle transition matrix, including invalid states", () => {
  const statuses: readonly ActionApprovalStatus[] = [
    "pending",
    "approved",
    "rejected",
    "cancelled",
    "expired",
    "consumed",
    "revoked",
  ];

  const allowedTargets: Record<ActionApprovalStatus, readonly ActionApprovalStatus[]> = {
    pending: ["approved", "rejected", "cancelled", "expired"],
    approved: ["consumed", "expired", "revoked"],
    rejected: [],
    cancelled: [],
    expired: [],
    consumed: [],
    revoked: [],
  };

  check("7x7 lifecycle transition matrix matches policy", () => {
    for (const fromStatus of statuses) {
      for (const toStatus of statuses) {
        const expected = allowedTargets[fromStatus].includes(toStatus);
        assert.equal(
          canTransitionActionApproval(fromStatus, toStatus),
          expected,
          `Transition ${fromStatus} -> ${toStatus} expected ${expected}`
        );
      }
    }
  });

  check("malformed and unknown statuses are denied in either position", () => {
    const invalid = ["unknown", "PENDING", "", "__proto__", "constructor", null, undefined, 0, {}];
    for (const value of invalid) {
      const status = value as ActionApprovalStatus;
      for (const valid of statuses) {
        assert.equal(canTransitionActionApproval(status, valid), false);
        assert.equal(canTransitionActionApproval(valid, status), false);
      }
    }
  });
});

// VER-D02 — Versioned fingerprint format.
runGroup("VER-D02", "Versioned fingerprint format", () => {
  check("fingerprint matches v1:<64-hex> format", () => {
    const fp = createActionFingerprint(baseInput());
    assert.match(fp, /^v1:[0-9a-f]{64}$/);
  });
});

// VER-D03 — Deterministic canonical property ordering.
runGroup("VER-D03", "Deterministic canonical property ordering", () => {
  check("top-level and nested object key order does not affect fingerprint", () => {
    const fpA = createActionFingerprint(
      baseInput({
        parameters: {
          z: 1,
          a: { d: true, b: [1, 2], c: "x" },
          m: null,
        },
      })
    );
    const fpB = createActionFingerprint(
      baseInput({
        parameters: {
          m: null,
          a: { c: "x", b: [1, 2], d: true },
          z: 1,
        },
      })
    );
    assert.equal(fpA, fpB);
  });
});

// VER-D04 — Independent SHA-256 reference calculation.
runGroup("VER-D04", "Independent SHA-256 reference calculation", () => {
  check("matches independent canonical JSON + SHA-256 calculation", () => {
    const input = baseInput({
      parameters: { b: "hello", a: 42 },
    });
    const canonicalPayload =
      '{"action":"cpis.verification.noop",' +
      '"expiresAt":"2026-12-31T23:59:59.000Z",' +
      '"impact":"medium",' +
      '"module":"governance",' +
      '"parameters":{"a":42,"b":"hello"},' +
      '"project":"cpis",' +
      '"requestedBy":"cpis-test-owner",' +
      '"requestedByType":"human",' +
      '"version":"v1"}';
    const expected =
      "v1:" + createHash("sha256").update(canonicalPayload, "utf8").digest("hex");
    assert.equal(createActionFingerprint(input), expected);
  });
});

// VER-D05 — All eight fingerprint-bound fields.
runGroup("VER-D05", "All eight fingerprint-bound fields", () => {
  const baseline = createActionFingerprint(baseInput());
  const mutations: Array<[string, Partial<ActionFingerprintInput>]> = [
    ["action", { action: "cpis.verification.other" }],
    ["expiresAt", { expiresAt: new Date("2027-01-01T00:00:00.000Z") }],
    ["impact: low", { impact: "low" }],
    ["impact: high", { impact: "high" }],
    ["module", { module: "decisions" }],
    ["parameters", { parameters: { alpha: 2, beta: "ok" } }],
    ["project", { project: "cpis-other" }],
    ["requestedBy", { requestedBy: "cpis-other-owner" }],
    ["requestedByType: agent", { requestedByType: "agent" }],
    ["requestedByType: system", { requestedByType: "system" }],
  ];

  for (const [field, override] of mutations) {
    check(`mutating ${field} changes fingerprint`, () => {
      assert.notEqual(createActionFingerprint(baseInput(override)), baseline);
    });
  }
});

// VER-D06 — Array ordering sensitivity.
runGroup("VER-D06", "Array ordering sensitivity", () => {
  check("array element order changes fingerprint", () => {
    const fpA = createActionFingerprint(baseInput({ parameters: { items: [1, 2, 3] } }));
    const fpB = createActionFingerprint(baseInput({ parameters: { items: [3, 2, 1] } }));
    assert.notEqual(fpA, fpB);
  });
});

// VER-D07 — Invalid JSON parameter values.
runGroup("VER-D07", "Invalid JSON parameter values", () => {
  const invalidValues: Array<[string, unknown]> = [
    ["undefined", undefined],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["-0", -0],
    ["bigint", 1n],
    ["function", () => true],
    ["symbol", Symbol("x")],
    ["Date", new Date()],
    ["Map", new Map()],
    ["RegExp", /abc/],
    ["Proxy", new Proxy({}, {})],
  ];

  for (const [label, value] of invalidValues) {
    check(`rejects ${label} inside parameters`, () => {
      assert.throws(() => createActionFingerprint(baseInput({ parameters: { value } })), TypeError);
    });
  }

  check("rejects non-object root parameters", () => {
    assert.throws(() => createActionFingerprint(baseInput({ parameters: [] })), TypeError);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: "str" })), TypeError);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: null })), TypeError);
  });
});

// VER-D08 — Circular references, sparse arrays, accessors and unsafe object keys.
runGroup("VER-D08", "Circular references, sparse arrays, accessors and unsafe object keys", () => {
  check("rejects circular object reference", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    assert.throws(() => createActionFingerprint(baseInput({ parameters: cyclic })), TypeError);
  });

  check("rejects sparse array", () => {
    // eslint-disable-next-line no-sparse-arrays
    const sparse = [1, , 3];
    assert.throws(
      () => createActionFingerprint(baseInput({ parameters: { sparse } })),
      TypeError
    );
  });

  check("rejects array with extra properties", () => {
    const arr = [1, 2] as unknown as Record<string, unknown>;
    arr.extra = "bad";
    assert.throws(() => createActionFingerprint(baseInput({ parameters: { arr } })), TypeError);
  });

  check("rejects getter/setter accessor property", () => {
    const withGetter = Object.defineProperty({}, "x", {
      enumerable: true,
      get() {
        return 1;
      },
    });
    assert.throws(() => createActionFingerprint(baseInput({ parameters: withGetter })), TypeError);
  });

  check("rejects non-enumerable property", () => {
    const withNonEnum = Object.defineProperty({}, "hidden", {
      enumerable: false,
      value: 1,
    });
    assert.throws(() => createActionFingerprint(baseInput({ parameters: withNonEnum })), TypeError);
  });

  check("rejects symbol key", () => {
    const withSym = { [Symbol("s")]: 1 };
    assert.throws(() => createActionFingerprint(baseInput({ parameters: withSym })), TypeError);
  });

  for (const unsafeKey of ["__proto__", "constructor", "prototype"]) {
    check(`rejects unsafe key ${unsafeKey}`, () => {
      const obj = Object.defineProperty({}, unsafeKey, {
        enumerable: true,
        value: "x",
      });
      assert.throws(() => createActionFingerprint(baseInput({ parameters: obj })), TypeError);
    });
  }
});

// VER-D09 — Exact 16 KiB parameter boundary (with UTF-8 multi-byte edge case).
runGroup("VER-D09", "Exact 16 KiB parameter boundary", () => {
  // {"s":"..."} has 8 bytes overhead: '{"s":"' (6) + '"}' (2).
  const overhead = Buffer.byteLength('{"s":""}', "utf8");
  const exactAscii = "a".repeat(MAX_PARAMETER_BYTES - overhead);
  const overAscii = "a".repeat(MAX_PARAMETER_BYTES - overhead + 1);

  check("accepts exact 16 KiB ASCII parameters", () => {
    const fp = createActionFingerprint(baseInput({ parameters: { s: exactAscii } }));
    assert.match(fp, /^v1:[0-9a-f]{64}$/);
  });

  check("rejects 16 KiB + 1 byte ASCII parameters", () => {
    assert.throws(
      () => createActionFingerprint(baseInput({ parameters: { s: overAscii } })),
      RangeError
    );
  });

  check("enforces 16 KiB boundary by UTF-8 byte length for multi-byte Unicode", () => {
    // 'é' is 2 bytes in UTF-8; 8188 * 2 = 16376 bytes + 8 bytes overhead = 16384 bytes.
    const exactUtf8 = "é".repeat((MAX_PARAMETER_BYTES - overhead) / 2);
    const fp = createActionFingerprint(baseInput({ parameters: { s: exactUtf8 } }));
    assert.match(fp, /^v1:[0-9a-f]{64}$/);

    const overUtf8 = exactUtf8 + "a";
    assert.throws(
      () => createActionFingerprint(baseInput({ parameters: { s: overUtf8 } })),
      RangeError
    );
  });
});

// VER-D10 — Exact maximum depth boundary.
runGroup("VER-D10", "Exact maximum depth boundary", () => {
  function nestedObject(depth: number): Record<string, unknown> {
    let current: Record<string, unknown> = { leaf: 1 };
    for (let i = 1; i < depth; i++) {
      current = { next: current };
    }
    return current;
  }

  check(`accepts depth ${MAX_PARAMETER_DEPTH}`, () => {
    const fp = createActionFingerprint(
      baseInput({ parameters: nestedObject(MAX_PARAMETER_DEPTH) })
    );
    assert.match(fp, /^v1:[0-9a-f]{64}$/);
  });

  check(`rejects depth ${MAX_PARAMETER_DEPTH + 1}`, () => {
    assert.throws(
      () => createActionFingerprint(baseInput({ parameters: nestedObject(MAX_PARAMETER_DEPTH + 1) })),
      RangeError
    );
  });
});

// VER-D11 — Invalid expiration values.
runGroup("VER-D11", "Invalid expiration values", () => {
  check("rejects invalid Date(NaN)", () => {
    assert.throws(
      () => createActionFingerprint(baseInput({ expiresAt: new Date(Number.NaN) })),
      RangeError
    );
  });

  check("rejects non-Date expiresAt", () => {
    assert.throws(
      () =>
        createActionFingerprint(
          baseInput({ expiresAt: "2026-12-31T23:59:59.000Z" as unknown as Date })
        ),
      TypeError
    );
  });
});

// VER-D12 — Explicit action allowlist and unknown action denial.
runGroup("VER-D12", "Explicit action allowlist and unknown action denial", () => {
  check("registered allowlist contains cpis.verification.noop", () => {
    assert.deepEqual(REGISTERED_ACTIONS, ["cpis.verification.noop"]);
    assert.equal(isRegisteredAction("cpis.verification.noop"), true);
  });

  check("unknown and non-string actions are denied", () => {
    assert.equal(isRegisteredAction("cpis.unknown.action"), false);
    assert.equal(isRegisteredAction(""), false);
    assert.equal(isRegisteredAction(null), false);
    assert.equal(isRegisteredAction(123), false);
  });
});

// VER-D13 — All seven Action Approval permissions across existing roles.
runGroup("VER-D13", "All seven Action Approval permissions across existing roles", () => {
  const actionPermissions: readonly Permission[] = [
    "action_approval:read",
    "action_approval:request",
    "action_approval:approve",
    "action_approval:reject",
    "action_approval:cancel",
    "action_approval:consume",
    "action_approval:revoke",
  ];

  assert.equal(isKnownPermission("action_approval:revoke"), true);

  check("project_owner has all 7 action_approval permissions", () => {
    for (const perm of actionPermissions) {
      assert.equal(roleHasPermission("project_owner", perm), true);
    }
  });

  check("decision_contributor and decision_observer have 0 action_approval permissions", () => {
    for (const role of ["decision_contributor", "decision_observer"] as const) {
      for (const perm of actionPermissions) {
        assert.equal(roleHasPermission(role, perm), false);
      }
    }
  });
});

// VER-D14 — Existing Project Decision permission regression.
runGroup("VER-D14", "Existing Project Decision permission regression", () => {
  const expected: Record<Role, Record<"decision:read" | "decision:create" | "decision:approve", boolean>> = {
    project_owner: {
      "decision:read": true,
      "decision:create": true,
      "decision:approve": true,
    },
    decision_contributor: {
      "decision:read": true,
      "decision:create": true,
      "decision:approve": false,
    },
    decision_observer: {
      "decision:read": true,
      "decision:create": false,
      "decision:approve": false,
    },
  };

  check("decision permissions match baseline matrix", () => {
    for (const [role, perms] of Object.entries(expected) as Array<[Role, Record<string, boolean>]>) {
      for (const [perm, allowed] of Object.entries(perms)) {
        assert.equal(roleHasPermission(role, perm), allowed);
      }
    }
  });
});

// VER-D15 — Default deny for unknown roles and permissions.
runGroup("VER-D15", "Default deny for unknown roles and permissions", () => {
  check("unknown roles and permissions return false", () => {
    assert.equal(isKnownRole("admin"), false);
    assert.equal(isKnownPermission("action_approval:delete"), false);
    assert.equal(roleHasPermission("admin", "action_approval:read"), false);
    assert.equal(roleHasPermission("project_owner", "action_approval:delete"), false);
  });

  check("identityHasPermission denies inactive, empty-role, or unknown-role identities", () => {
    const baseIdentity: ActorIdentity = {
      actorId: "owner-1",
      actorType: "human",
      roles: ["project_owner"],
      status: "active",
    };
    assert.equal(identityHasPermission(baseIdentity, "action_approval:read"), true);
    assert.equal(
      identityHasPermission({ ...baseIdentity, status: "inactive" }, "action_approval:read"),
      false
    );
    assert.equal(
      identityHasPermission({ ...baseIdentity, roles: [] }, "action_approval:read"),
      false
    );
    assert.equal(
      identityHasPermission(
        { ...baseIdentity, roles: ["unknown_role" as Role] },
        "action_approval:read"
      ),
      false
    );
  });
});

runGroup("PDI-01", "BSON keys and well-formed Unicode", () => {
  for (const key of ["root\u0000key", "\ud800", "\udc00"]) {
    assert.equal(isBsonCompatibleParameterKey(key), false);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: { [key]: 1 } })), TypeError);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: { a: [{ [key]: 1 }] } })), TypeError);
  }

  const fields = ["project", "module", "action", "requestedBy", "requestedByType", "impact"] as const;
  for (const value of ["\ud800", "\udc00"]) {
    assert.equal(isWellFormedPersistentString(value), false);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: { value } })), TypeError);
    assert.throws(() => createActionFingerprint(baseInput({ parameters: { values: [value] } })), TypeError);
    for (const field of fields) {
      const override = { [field]: value } as Partial<ActionFingerprintInput>;
      assert.throws(() => createActionFingerprint(baseInput(override)), TypeError, field);
    }
  }

  for (const value of ["日本語", "العربية", "🌍", "\ud800\udc00", "\ufffd", "é", "e\u0301"]) {
    assert.equal(isWellFormedPersistentString(value), true);
    assert.equal(isBsonCompatibleParameterKey(value), true);
  }
  assert.equal(isWellFormedPersistentString("a\u0000b"), true);
  assert.equal(isWellFormedPersistentString(null), false);
});

runGroup("PDI-02", "Independent Unicode and NUL v1 compatibility fixture", () => {
  const nfc = "é";
  const nfd = "e\u0301";
  const parameters = {
    nfd, nfc, nul: "a\u0000b", text: ["日本語", "العربية", "🌍", "\ud800\udc00", "\ufffd"],
  };
  const canonical =
    '{"action":"cpis.verification.noop","expiresAt":"2026-12-31T23:59:59.000Z",' +
    '"impact":"medium","module":"governance","parameters":{"nfc":"é","nfd":"e\u0301",' +
    '"nul":"a\\u0000b","text":["日本語","العربية","🌍","𐀀","�"]},"project":"cpis",' +
    '"requestedBy":"cpis-test-owner","requestedByType":"human","version":"v1"}';
  const expected = "v1:" + createHash("sha256").update(canonical, "utf8").digest("hex");
  assert.equal(createActionFingerprint(baseInput({ parameters })), expected);
  assert.notEqual(createActionFingerprint(baseInput({ parameters: { ...parameters, nfd: nfc } })), expected);
});

runGroup("PDI-03", "Scope validation and exact grant semantics", () => {
  const global = [{ level: "global" }] as const;
  const project = [{ level: "project", project: "cpis" }] as const;
  const module = [{ level: "module", project: "cpis", module: "governance" }] as const;
  for (const invalid of ["\ud800", "\udc00", " cpis", "", "*", null]) {
    assert.equal(isValidScopeName(invalid), false);
    assert.equal(isValidScopeGrant({ level: "project", project: invalid }), false);
    assert.equal(isValidScopeGrants([{ level: "module", project: "cpis", module: invalid }]), false);
    assert.equal(isValidResourceScope({ project: invalid, module: "governance" }), false);
    assert.equal(isValidResourceScope({ project: "cpis", module: invalid }), false);
    assert.equal(scopeGrantsAllowResource(global, { project: invalid, module: "governance" }), false);
    assert.equal(scopeGrantsAllowResource(global, { project: "cpis", module: invalid }), false);
  }
  for (const invalid of [null, [], [{ level: "global", project: "cpis" }], [...global, { level: "unknown" }]]) {
    assert.equal(isValidScopeGrants(invalid), false);
    assert.equal(scopeGrantsAllowResource(invalid, { project: "cpis", module: "governance" }), false);
  }
  assert.equal(isValidResourceScope({ project: "cpis" }), false);
  assert.equal(scopeGrantsAllowResource(global, { project: "日本語", module: "🌍" }), true);
  assert.equal(scopeGrantsAllowResource(project, { project: "cpis", module: "other" }), true);
  assert.equal(scopeGrantsAllowResource(project, { project: "CPIS", module: "governance" }), false);
  assert.equal(scopeGrantsAllowResource(module, { project: "cpis", module: "governance" }), true);
  assert.equal(scopeGrantsAllowResource(module, { project: "cpis", module: "other" }), false);
  assert.equal(scopeGrantsAllowResource([{ level: "project", project: "é" }], {
    project: "e\u0301", module: "governance",
  }), false);
});

async function createOwnerContext(actorId = "cpis-tést-owner"): Promise<AuthorizationContext> {
  const key = "a".repeat(64);
  const savedId = process.env.CPIS_OWNER_ID;
  const savedKey = process.env.CPIS_OWNER_API_KEY;
  try {
    process.env.CPIS_OWNER_ID = actorId;
    process.env.CPIS_OWNER_API_KEY = key;
    return await authenticateOwner(key);
  } finally {
    if (savedId === undefined) delete process.env.CPIS_OWNER_ID;
    else process.env.CPIS_OWNER_ID = savedId;
    if (savedKey === undefined) delete process.env.CPIS_OWNER_API_KEY;
    else process.env.CPIS_OWNER_API_KEY = savedKey;
  }
}

async function withOwner(fn: (context: AuthorizationContext) => void): Promise<void> {
  const context = await createOwnerContext();
  try {
    fn(context);
  } finally {
    invalidateAuthorizationContext(context);
  }
}

function approvalFixture(overrides: Partial<ActionApprovalData> = {}): ActionApprovalData {
  const data = {
    action: "cpis.verification.noop",
    expiresAt: new Date("2026-12-31T23:59:59.000Z"),
    impact: "medium",
    module: "governance",
    parameters: {},
    project: "cpis",
    requestedBy: "cpis-tést-owner",
    requestedByType: "human",
  } as const;
  return {
    ...data,
    ...overrides,
    _id: new Types.ObjectId("000000000000000000000001"),
    actionFingerprint: createActionFingerprint({ ...data, ...overrides }),
    reason: "Offline authorization verification",
    status: "pending",
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function denies(fn: () => unknown, status: number, code: string): void {
  assert.throws(fn, (error: unknown) =>
    error instanceof AppError && error.statusCode === status && error.code === code
  );
}

const ownerGroups: Array<() => Promise<void>> = [];

const operationPermissions = [
  ["read", "action_approval:read"],
  ["request", "action_approval:request"],
  ["approve", "action_approval:approve"],
  ["reject", "action_approval:reject"],
  ["cancel", "action_approval:cancel"],
  ["consume", "action_approval:consume"],
  ["revoke", "action_approval:revoke"],
] as const satisfies readonly (readonly [ActionApprovalOperation, Permission])[];

ownerGroups.push(() => runAsyncGroup("AUTH-01", "Actual permission mappings and invalid operation denial", async () => {
  await withOwner((context) => {
    const original = authorizationPolicy.assertPermission;
    const requested: Permission[] = [];
    // Observe delegation while executing the real permission check.
    authorizationPolicy.assertPermission = (candidate, permission) => {
      requested.push(permission);
      return original(candidate, permission);
    };
    try {
      for (const [operation, permission] of operationPermissions) {
        assert.equal(assertActionApprovalPermission(context, operation).actorId, "cpis-tést-owner");
        assert.equal(requested.at(-1), permission);
      }
    } finally {
      authorizationPolicy.assertPermission = original;
    }

    for (const invalid of ["delete", "constructor", "toString", "hasOwnProperty", "__proto__", null, 1]) {
      denies(() => assertActionApprovalPermission(context, invalid as ActionApprovalOperation), 403, "PERMISSION_DENIED");
    }
  });
}));

ownerGroups.push(() => runAsyncGroup("AUTH-02", "Actual trusted contexts, scope and requester authorization", async () => {
  await withOwner((context) => {
    for (const untrusted of [undefined, null, {}, Object.freeze(Object.create(null))]) {
      denies(() => assertActionApprovalPermission(untrusted as AuthorizationContext, "read"), 401, "OWNER_UNAUTHORIZED");
      denies(() => assertActionApprovalResourceAuthorization(
        untrusted as AuthorizationContext, "consume", approvalFixture(),
      ), 401, "OWNER_UNAUTHORIZED");
    }
    const approval = approvalFixture();
    for (const operation of ["read", "request", "reject", "consume"] as const) {
      assert.equal(assertActionApprovalResourceAuthorization(context, operation, approval).actorId, approval.requestedBy);
    }
    for (const operation of ["read", "request"] as const) {
      denies(() => assertActionApprovalResourceAuthorization(context, operation, {
        ...approval, module: "\ud800",
      }), 403, "SCOPE_DENIED");
    }
    denies(() => assertActionApprovalResourceAuthorization(context, "approve", approval), 403, "SELF_APPROVAL_DENIED");
    denies(() => assertActionApprovalResourceAuthorization(context, "approve", {
      ...approval, requestedByType: "agent",
    }), 403, "SELF_APPROVAL_DENIED");

    const other = approvalFixture({ requestedBy: "other-requester", requestedByType: "agent" });
    assert.equal(assertActionApprovalResourceAuthorization(context, "cancel", other).actorId, approval.requestedBy);
    assert.equal(assertActionApprovalResourceAuthorization(context, "approve", other).actorId, approval.requestedBy);

    for (const patch of [
      { requestedBy: other.requestedBy }, { requestedBy: "CPIS-tést-owner" },
      { requestedBy: "cpis-te\u0301st-owner" }, { requestedBy: " cpis-tést-owner" },
      { requestedBy: "" }, { requestedByType: "agent" }, { requestedByType: "system" },
    ] as const) {
      denies(() => assertActionApprovalResourceAuthorization(context, "consume", {
        ...approval, ...patch,
      }), 403, "ACTION_APPROVAL_CONSUME_DENIED");
    }

    invalidateAuthorizationContext(context);
    denies(() => assertActionApprovalPermission(context, "read"), 401, "OWNER_UNAUTHORIZED");
    denies(() => assertActionApprovalResourceAuthorization(context, "consume", approval), 401, "OWNER_UNAUTHORIZED");
  });
}));

ownerGroups.push(() => runAsyncGroup("AUTH-03", "Requester branches with simulated permission dependency", async () => {
  await withOwner((context) => {
    const original = authorizationPolicy.assertPermission;
    const agent: ActorIdentity = {
      actorId: "agent-requester", actorType: "agent", roles: ["decision_contributor"], status: "active",
    };
    const approval = approvalFixture({ requestedBy: agent.actorId, requestedByType: agent.actorType });
    try {
      // Production authentication cannot issue this identity with Action Approval permissions.
      // Only the permission dependency is simulated; the resource policy and scope check are real.
      authorizationPolicy.assertPermission = () => agent;
      assert.equal(assertActionApprovalResourceAuthorization(context, "cancel", approval), agent);
      assert.equal(assertActionApprovalResourceAuthorization(context, "consume", approval), agent);
      denies(() => assertActionApprovalResourceAuthorization(context, "cancel", {
        ...approval, requestedBy: "another-agent",
      }), 403, "ACTION_APPROVAL_CANCEL_DENIED");
      denies(() => assertActionApprovalResourceAuthorization(context, "cancel", {
        ...approval, requestedByType: "system",
      }), 403, "ACTION_APPROVAL_CANCEL_DENIED");
    } finally {
      authorizationPolicy.assertPermission = original;
    }
    assert.equal(authorizationPolicy.assertPermission, original);
  });
}));

function revocationFixture(
  status: ActionApprovalStatus = "approved",
  expiresAt = new Date("2030-01-01T00:01:00Z"),
): ActionApprovalData {
  return {
    ...approvalFixture({ expiresAt, parameters: { nested: [1, "é"] } }),
    status,
  };
}

function expectServiceError(error: unknown, status: number, code: string): boolean {
  return error instanceof AppError && error.statusCode === status && error.code === code;
}

async function rejectsService(
  operation: () => Promise<unknown>, status: number, code: string,
): Promise<void> {
  await asyncAssertion(() => nodeAssert.rejects(operation, (error: unknown) =>
    expectServiceError(error, status, code)));
}

async function asyncAssertion(fn: () => Promise<unknown>): Promise<void> {
  totalAssertions++;
  try {
    await fn();
    passedAssertions++;
  } catch (error) {
    failedAssertions++;
    throw error;
  }
}

async function runAsyncGroup(id: string, title: string, fn: () => Promise<void>): Promise<void> {
  totalGroups++;
  const start = totalAssertions;
  console.log(`\n[${id}] ${title}`);
  try {
    await fn();
    passedGroups++;
    console.log(`PASS GROUP: ${id} (${totalAssertions - start} assertions)`);
  } catch (error) {
    failedGroups++;
    console.error(`FAIL GROUP: ${id} ->`, error);
  }
}

ownerGroups.push(() => runAsyncGroup("REV-01", "Revoke uses the actual permission and resource policies", async () => {
  const approval = revocationFixture();
  await withOwner((context) => {
    const other = { ...approval, requestedBy: "other-requester", requestedByType: "agent" } as const;
    assert.equal(assertActionApprovalResourceAuthorization(context, "revoke", other).actorId, approval.requestedBy);
    denies(() => assertActionApprovalResourceAuthorization(context, "revoke", {
      ...other, module: "*",
    }), 403, "SCOPE_DENIED");
    invalidateAuthorizationContext(context);
    denies(() => assertActionApprovalPermission(context, "revoke"), 401, "OWNER_UNAUTHORIZED");
  });
  for (const context of [undefined, {}]) {
    // Exercise the runtime boundary without asserting that the input is a trusted context.
    denies(() => Reflect.apply(assertActionApprovalPermission, undefined, [context, "revoke"]),
      401, "OWNER_UNAUTHORIZED");
  }
}));

type VerificationCleanup = () => void | Promise<void>;

async function withVerificationCleanup(
  verify: (cleanup: VerificationCleanup[]) => Promise<void>,
): Promise<void> {
  const cleanup: VerificationCleanup[] = [];
  const failures: unknown[] = [];
  try {
    await verify(cleanup);
  } catch (error) {
    failures.push(error);
  }
  for (const release of cleanup.reverse()) {
    try {
      await release();
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) throw new AggregateError(failures, "Verification and cleanup failures");
}

async function verifyRevocationPersistence(): Promise<void> {
  const approval = revocationFixture();
  const timestamp = new Date("2030-01-01T00:00:00Z");
  const actorId = "revocation-verifier";
  const event = {
    approvalId: approval._id, project: approval.project, module: approval.module,
    action: "action_approval_revoked", actorId, fromStatus: "approved",
    toStatus: "revoked", actionFingerprint: approval.actionFingerprint, occurredAt: timestamp,
  } satisfies CreateActionApprovalEventData;
  await asyncAssertion(() => new ActionApproval(approval).validate());
  await asyncAssertion(() => new ActionApproval({
    ...approval, status: "revoked", revokedBy: actorId, revokedAt: timestamp,
  }).validate());
  await asyncAssertion(() => new ActionApprovalEvent(event).validate());
  for (const patch of [
    { fromStatus: "pending" }, { fromStatus: "revoked" },
    { fromStatus: "consumed" }, { fromStatus: null }, { toStatus: "consumed" },
  ] as const) {
    await asyncAssertion(() => nodeAssert.rejects(
      new ActionApprovalEvent({ ...event, ...patch }).validate(), { name: "ValidationError" },
    ));
  }

  await withVerificationCleanup(async cleanup => {
    // Creating a driver client and session does not open a network connection.
    const client = new mongoose.mongo.MongoClient("mongodb://127.0.0.1:27017");
    cleanup.push(() => client.close());
    const session = client.startSession();
    cleanup.push(() => session.endSession());
    const commands: unknown[][] = [];
    const intercept = mock.method(ActionApproval.collection, "findOneAndUpdate", async (...args: unknown[]) => {
      commands.push(args);
      return null;
    });
    cleanup.push(() => intercept.mock.restore());
    const grants: ScopeGrants = [{ level: "project", project: approval.project }];
    const input = {
      id: approval._id, grants, fromStatus: "approved", toStatus: "revoked", actorId,
      expectedRequestedBy: approval.requestedBy, expectedRequestedByType: approval.requestedByType,
      expectedActionFingerprint: approval.actionFingerprint,
    } satisfies ActionApprovalTransitionInput;

    await asyncAssertion(() => nodeAssert.rejects(
      () => actionApprovalRepository.transition(input, session), /active transaction/,
    ));
    session.startTransaction();
    await actionApprovalRepository.transition(input, session);
    await actionApprovalRepository.transition({
      ...input, toStatus: "consumed", actorId: approval.requestedBy,
    }, session);

    // Both production repository calls must reach the collection interception.
    assert.equal(commands.length, 2);
    const [filter, update, options] = commands[0];
    assert.deepEqual(filter, commands[1][0]);
    assert.deepEqual(filter, { $and: [
      { _id: approval._id, status: "approved", requestedBy: approval.requestedBy,
        requestedByType: approval.requestedByType, actionFingerprint: approval.actionFingerprint },
      buildScopeQuery(grants),
      { $expr: { $and: [
        { $eq: [{ $type: "$expiresAt" }, "date"] },
        { $gt: ["$expiresAt", "$$NOW"] },
      ] } },
    ] });
    assert.deepEqual(update, {
      $set: { status: "revoked", revokedBy: actorId },
      $currentDate: { updatedAt: true, revokedAt: true },
    });
    assert.ok(options && typeof options === "object");
    assert.equal("session" in options && options.session, session);
    assert.deepEqual("collation" in options && options.collation, { locale: "simple" });
  });
}

async function verifyRevocationService(
  afterFirstHook?: (
    context: AuthorizationContext, client: InstanceType<typeof mongoose.mongo.MongoClient>,
    session: ClientSession,
  ) => void,
): Promise<void> {
  await withVerificationCleanup(async cleanup => {
    const timestamp = new Date("2030-01-01T00:00:00Z");
    const context = await createOwnerContext();
    cleanup.push(() => invalidateAuthorizationContext(context));
    const client = new mongoose.mongo.MongoClient("mongodb://127.0.0.1:27017");
    cleanup.push(() => client.close());
    const session = client.startSession();
    cleanup.push(() => session.endSession());
    const approval = revocationFixture();
    let state = approval;
    let staged = approval;
    let events: CreateActionApprovalEventData[] = [];
    let currentEvents: CreateActionApprovalEventData[] = [];
    let writes: ActionApprovalTransitionInput[] = [];
    let ended = 0;
    let attempts = 0;
    let grants: ScopeGrants = [{ level: "global" }];
    let failAudit = false;
    let retry: (() => void) | undefined;
    let bypassLookupScope = false;
    let beforeRead: (() => void) | undefined;
    const sentinel = new Error("Simulated audit failure");
    const restore = (hook: { mock: { restore(): void } }) => {
      cleanup.push(() => hook.mock.restore());
    };
    restore(mock.method(mongoose, "startSession", async () => session));
    afterFirstHook?.(context, client, session);
    restore(mock.method(session, "endSession", async () => { ended++; }));
    restore(mock.method(session, "withTransaction", async <T>(fn: (session: ClientSession) => Promise<T>, options: unknown) => {
        nodeAssert.deepEqual(options, { readPreference: "primary", writeConcern: { w: "majority" } });
        for (;;) {
          attempts++;
          staged = state;
          currentEvents = [];
          const result = await fn(session);
          if (retry) {
            const onRetry = retry;
            retry = undefined;
            onRetry();
            continue;
          }
          state = staged;
          events.push(...currentEvents);
          return result;
        }
    }));
    restore(mock.method(scopeAuthorizationPolicy, "requireGrants", () => grants));
    restore(mock.method(actionApprovalRepository, "findById", async (id: Types.ObjectId, scope: ScopeGrants, actual?: ClientSession) => {
        nodeAssert.equal(actual, session);
        await Promise.resolve();
        beforeRead?.();
        return id.equals(staged._id) && (bypassLookupScope || scopeGrantsAllowResource(scope, staged)) ? staged : null;
    }));
    restore(mock.method(actionApprovalRepository, "transition", async (input: ActionApprovalTransitionInput, actual: ClientSession) => {
        nodeAssert.equal(actual, session);
        writes.push(input);
        const expired = staged.expiresAt <= timestamp;
        if (input.fromStatus !== staged.status || expired !== (input.toStatus === "expired")) return null;
        staged = { ...staged, status: input.toStatus, updatedAt: timestamp };
        if (input.toStatus === "revoked") {
          staged.revokedBy = input.actorId;
          staged.revokedAt = timestamp;
        } else if (input.toStatus === "consumed") {
          staged.consumedBy = input.actorId;
          staged.consumedAt = timestamp;
        }
        return staged;
    }));
    restore(mock.method(actionApprovalEventRepository, "create", async (event: CreateActionApprovalEventData, actual: ClientSession) => {
        nodeAssert.equal(actual, session);
        if (failAudit) throw sentinel;
        currentEvents.push(event);
        return event;
    }));
    const reset = (row = revocationFixture()) => {
      state = row;
      events = [];
      writes = [];
      grants = [{ level: "global" }];
      failAudit = false;
      retry = undefined;
      beforeRead = undefined;
      bypassLookupScope = false;
    };
    const revoke = () => actionApprovalService.revoke(approval._id, context);
    const conflict = (fn: () => Promise<unknown>) =>
      rejectsService(fn, 409, "ACTION_APPROVAL_STATE_CONFLICT");
    const { project, module, action } = approval;
    const matchingInput = { project, module, action, parameters: { nested: [1, "é"] } };
    const consume = () => actionApprovalService.consume(approval._id, matchingInput, context);

    await runAsyncGroup("REV-03", "Simulated persistence: revocation, visibility and terminal states", async () => {
      const incumbent = revocationFixture();
      reset({ ...incumbent, requestedBy: "different-requester", actionFingerprint: createActionFingerprint({
        ...incumbent, requestedBy: "different-requester",
      }) });
      const fingerprint = state.actionFingerprint;
      const result = await revoke();
      assert.deepEqual([result.status, result.revokedBy, result.revokedAt, result.actionFingerprint],
        ["revoked", "cpis-tést-owner", timestamp, fingerprint]);
      assert.deepEqual(events, [{
        approvalId: approval._id, project, module, action: "action_approval_revoked",
        actorId: "cpis-tést-owner", fromStatus: "approved", toStatus: "revoked",
        actionFingerprint: fingerprint, occurredAt: timestamp,
      }]);
      await conflict(revoke);
      assert.equal(writes.length, 1);
      assert.equal(events.length, 1);

      reset(revocationFixture("revoked"));
      await conflict(consume);
      const reviewer = await createOwnerContext("revocation-reviewer");
      try {
        await conflict(() => actionApprovalService.approve(approval._id, reviewer));
      } finally {
        invalidateAuthorizationContext(reviewer);
      }
      assert.deepEqual([writes.length, events.length, state.status], [0, 0, "revoked"]);
      for (const status of ["pending", "rejected", "cancelled", "consumed", "expired"] as const) {
        reset(revocationFixture(status));
        await conflict(revoke);
        assert.deepEqual([state.status, events.length], [status, 0]);
      }

      reset();
      grants = [{ level: "project", project: "different-project" }];
      await rejectsService(revoke, 404, "ACTION_APPROVAL_NOT_FOUND");
      assert.deepEqual([writes.length, events.length], [0, 0]);
    });

    await runAsyncGroup("REV-06", "Post-lookup denial uses the actual resource policy", async () => {
      const unauthorized = revocationFixture();
      unauthorized.module = "*";
      reset(unauthorized);
      bypassLookupScope = true;
      const scopeCheck = mock.method(scopeAuthorizationPolicy, "assertScope");
      try {
        await rejectsService(revoke, 403, "SCOPE_DENIED");
        nodeAssert.equal(scopeCheck.mock.callCount(), 1);
        assert.equal(scopeCheck.mock.calls[0].arguments[0], context);
        assert.deepEqual(scopeCheck.mock.calls[0].arguments[1], {
          project: unauthorized.project, module: "*",
        });
        assert.equal(writes.length, 0);
        assert.deepEqual([currentEvents.length, events.length], [0, 0]);
        assert.deepEqual(state, { ...revocationFixture(), module: "*" });
      } finally {
        scopeCheck.mock.restore();
      }
    });

    await runAsyncGroup("REV-04", "Simulated persistence: expiration, audit failure and retry", async () => {
      for (const from of ["approved", "pending"] as const) {
        reset(revocationFixture(from, timestamp));
        await conflict(revoke);
        assert.equal(state.status, "expired");
        assert.deepEqual(events.map(e => [e.action, e.fromStatus, e.toStatus]),
          [["action_approval_expired", from, "expired"]]);
      }
      reset();
      failAudit = true;
      const beforeFailure = ended;
      await asyncAssertion(() => nodeAssert.rejects(revoke, err => err === sentinel));
      assert.deepEqual([state.status, events.length, ended], ["approved", 0, beforeFailure + 1]);

      // Invalidate the genuine context between attempts; no new authorization is issued.
      const retryContext = await createOwnerContext();
      try {
        reset();
        retry = () => invalidateAuthorizationContext(retryContext);
        const beforeRetry = attempts;
        await rejectsService(() => actionApprovalService.revoke(approval._id, retryContext), 401, "OWNER_UNAUTHORIZED");
        assert.deepEqual([attempts - beforeRetry, writes.length, state.status, events.length],
          [2, 1, "approved", 0]);
      } finally {
        invalidateAuthorizationContext(retryContext);
      }
    });

    await runAsyncGroup("REV-05", "Consumption snapshot and fingerprint regression", async () => {
      reset();
      const changed = { ...matchingInput, parameters: { nested: [2, "é"] } };
      beforeRead = () => { changed.parameters.nested[0] = 1; };
      await conflict(() => actionApprovalService.consume(approval._id, changed, context));
      assert.deepEqual([writes.length, events.length], [0, 0]);

      reset();
      state = { ...state, actionFingerprint: "v1:" + "0".repeat(64) };
      await conflict(consume);
      assert.deepEqual([writes.length, events.length], [0, 0]);

      reset();
      const captured = { ...matchingInput, parameters: { nested: [1, "é"] } };
      retry = () => { captured.parameters.nested[0] = 2; };
      const consumed = await actionApprovalService.consume(approval._id, captured, context);
      assert.equal(consumed.status, "consumed");
      assert.deepEqual(writes.map(w => w.expectedActionFingerprint),
        [approval.actionFingerprint, approval.actionFingerprint]);
      assert.deepEqual(events.map(e => e.action), ["action_approval_consumed"]);
    });
  });
}

async function verifyPartialSetupCleanup(): Promise<void> {
  const sentinel = new Error("Controlled partial verification setup failure");
  const originalStartSession = mongoose.startSession;
  const observations: {
    context?: AuthorizationContext;
    session?: ClientSession;
    closeCalls?: () => number;
    connectCalls?: () => number;
  } = {};
  let restoreObservers = () => {};
  try {
    await asyncAssertion(() => nodeAssert.rejects(
      () => verifyRevocationService((context, client, session) => {
        observations.context = context;
        observations.session = session;
        const close = mock.method(client, "close");
        restoreObservers = () => close.mock.restore();
        const connect = mock.method(client, "connect", async () => {
          throw new Error("Offline verifier must not connect");
        });
        restoreObservers = () => {
          connect.mock.restore();
          close.mock.restore();
        };
        observations.closeCalls = () => close.mock.callCount();
        observations.connectCalls = () => connect.mock.callCount();
        nodeAssert.notEqual(mongoose.startSession, originalStartSession);
        nodeAssert.equal(assertActionApprovalPermission(context, "revoke").actorId, "cpis-tést-owner");
        throw sentinel;
      }),
      error => error === sentinel,
    ));
    assert.equal(mongoose.startSession, originalStartSession);
    assert.equal(observations.session?.hasEnded, true);
    assert.equal(observations.closeCalls?.(), 1);
    assert.equal(observations.connectCalls?.(), 0);
    denies(() => assertActionApprovalPermission(observations.context!, "revoke"),
      401, "OWNER_UNAUTHORIZED");
  } finally {
    restoreObservers();
  }
}

async function finishVerification(): Promise<void> {
  for (const group of ownerGroups) await group();
  await runAsyncGroup("REV-02", "Revocation models and intercepted repository predicates", verifyRevocationPersistence);
  await verifyRevocationService();
  await runAsyncGroup("REV-07", "Partial setup failure releases offline resources", verifyPartialSetupCleanup);
  console.log("\n=== Verification Summary ===");
  console.log(`Groups: ${passedGroups}/${totalGroups} passed (${failedGroups} failed)`);
  console.log(`Assertions: ${passedAssertions}/${totalAssertions} passed (${failedAssertions} failed)`);
  if (failedGroups > 0 || failedAssertions > 0) process.exitCode = 1;
}

void withOfflineIdentitySecurity(finishVerification).catch(error => {
  console.error("Verification stopped:", error);
  process.exitCode = 1;
});
