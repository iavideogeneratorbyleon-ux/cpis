import nodeAssert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Types } from "mongoose";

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
  ];

  const allowedTargets: Record<ActionApprovalStatus, readonly ActionApprovalStatus[]> = {
    pending: ["approved", "rejected", "cancelled", "expired"],
    approved: ["consumed", "expired"],
    rejected: [],
    cancelled: [],
    expired: [],
    consumed: [],
  };

  check("6x6 lifecycle transition matrix matches policy", () => {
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

// VER-D13 — All six Action Approval permissions across existing roles.
runGroup("VER-D13", "All six Action Approval permissions across existing roles", () => {
  const actionPermissions: readonly Permission[] = [
    "action_approval:read",
    "action_approval:request",
    "action_approval:approve",
    "action_approval:reject",
    "action_approval:cancel",
    "action_approval:consume",
  ];

  check("project_owner has all 6 action_approval permissions", () => {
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

function withOwner(fn: (context: AuthorizationContext) => void): void {
  const key = "a".repeat(64);
  const savedId = process.env.CPIS_OWNER_ID;
  const savedKey = process.env.CPIS_OWNER_API_KEY;
  let context: AuthorizationContext | undefined;
  try {
    process.env.CPIS_OWNER_ID = "cpis-tést-owner";
    process.env.CPIS_OWNER_API_KEY = key;
    context = authenticateOwner(key);
    fn(context);
  } finally {
    if (context) invalidateAuthorizationContext(context);
    if (savedId === undefined) delete process.env.CPIS_OWNER_ID;
    else process.env.CPIS_OWNER_ID = savedId;
    if (savedKey === undefined) delete process.env.CPIS_OWNER_API_KEY;
    else process.env.CPIS_OWNER_API_KEY = savedKey;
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

const operationPermissions = [
  ["read", "action_approval:read"],
  ["request", "action_approval:request"],
  ["approve", "action_approval:approve"],
  ["reject", "action_approval:reject"],
  ["cancel", "action_approval:cancel"],
  ["consume", "action_approval:consume"],
] as const satisfies readonly (readonly [ActionApprovalOperation, Permission])[];

runGroup("AUTH-01", "Actual permission mappings and invalid operation denial", () => {
  withOwner((context) => {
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
});

runGroup("AUTH-02", "Actual trusted contexts, scope and requester authorization", () => {
  withOwner((context) => {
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
});

runGroup("AUTH-03", "Requester branches with simulated permission dependency", () => {
  withOwner((context) => {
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
});

console.log("\n=== Verification Summary ===");
console.log(`Groups: ${passedGroups}/${totalGroups} passed (${failedGroups} failed)`);
console.log(`Assertions: ${passedAssertions}/${totalAssertions} passed (${failedAssertions} failed)`);

if (failedGroups > 0 || failedAssertions > 0) {
  process.exitCode = 1;
}
