import assert from "node:assert/strict";
import { mock } from "node:test";
import { createHash } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import { authenticateOwner, resolveTrustedIdentity, writeIdentityFence } from "../governance/identityContext.js";
import { identitySecurityRepository } from "../repositories/identitySecurity.repository.js";
import { identitySecurityEventRepository } from "../repositories/identitySecurityEvent.repository.js";
import { identitySecurityService, runExceptionalIdentityOperation } from "../services/identitySecurity.service.js";
import type { IdentityKey, IdentitySecurityState } from "../types/identitySecurity.types.js";
import type { AuthorizationContext } from "../types/identity.types.js";
import { IdentitySecurity } from "../models/identitySecurity.model.js";
import { AppError } from "../utils/appError.js";

const timestamp = new Date("2030-01-01");
function activeState(key: IdentityKey): IdentitySecurityState {
  return { ...key, createdAt: timestamp, updatedAt: timestamp,
    generation: 1, fenceVersion: 0, status: "active" };
}

export async function withOfflineIdentitySecurity(operation: () => Promise<void>) {
  const find = mock.method(identitySecurityRepository, "find", async (key: IdentityKey) => activeState(key));
  const update = mock.method(identitySecurityRepository, "update",
    async (state: IdentitySecurityState) => ({ ...state, fenceVersion: state.fenceVersion + 1 }));
  const connect = mock.method(mongoose.mongo.MongoClient.prototype, "connect", async () => {
    throw new Error("Offline verification cannot connect");
  });
  try {
    await operation();
  } finally {
    find.mock.restore();
    update.mock.restore();
    connect.mock.restore();
    assert.equal(connect.mock.callCount(), 0);
  }
}

async function verify() {
  const key = { actorType: "human", actorId: "offline-owner" } as const;
  const ownerKey = "a".repeat(64);
  const recoveryKey = "b".repeat(64);
  process.env.CPIS_OWNER_ID = key.actorId;
  process.env.CPIS_OWNER_API_KEY = ownerKey;
  const hashKey = (value: string) => createHash("sha256").update(Buffer.from(value, "hex")).digest("hex");
  process.env.CPIS_RECOVERY_KEY_HASH = hashKey(recoveryKey);
  let transactionOptionChecks = 0;
  let newNegativeChecks = 0;
  let retryTransaction: (() => void) | undefined;
  const session = {
    inTransaction: () => true,
    endSession: async () => {},
    withTransaction: async (callback: () => Promise<unknown>, options: unknown) => {
      assert.deepEqual(options, { readPreference: "primary", writeConcern: { w: "majority" } });
      transactionOptionChecks++;
      const result = await callback();
      if (!retryTransaction) return result;
      retryTransaction();
      return callback();
    },
  } as unknown as ClientSession;
  let state: IdentitySecurityState | null = null;
  let history = false;
  let failRead = false;
  let failAudit = false;
  let audit: unknown;
  const guards = [
    mock.method(mongoose.mongo.MongoClient.prototype, "connect", async () => {
      throw new Error("Offline verification cannot connect");
    }),
    mock.method(mongoose, "startSession", async () => session),
    mock.method(identitySecurityRepository, "assertUniqueIndex", async () => {}),
    mock.method(identitySecurityRepository, "find", async (_key: IdentityKey, actual?: ClientSession) => {
      if (actual) assert.equal(actual, session);
      if (failRead) throw new Error("Synthetic store failure");
      return state;
    }),
    mock.method(identitySecurityRepository, "create", async (created: IdentityKey, actual: ClientSession) => {
      assert.equal(actual, session);
      return state = activeState(created);
    }),
    mock.method(identitySecurityRepository, "update",
      async (prior: IdentitySecurityState, actual: ClientSession, status?: IdentitySecurityState["status"]) => {
        assert.equal(actual, session);
        assert.deepEqual(prior, state);
        return state = { ...prior, status: status ?? prior.status,
          fenceVersion: prior.fenceVersion + 1, generation: prior.generation + (status ? 1 : 0) };
      }),
    mock.method(identitySecurityEventRepository, "hasHistory", async () => history),
    mock.method(identitySecurityEventRepository, "create", async (event: unknown, actual: ClientSession) => {
      assert.equal(actual, session);
      if (failAudit) throw new Error("Synthetic audit failure");
      history = true;
      audit = event;
    }),
  ];
  const denied = (callback: () => Promise<unknown>) => assert.rejects(callback,
    (error: unknown) => error instanceof AppError && error.code === "IDENTITY_SECURITY_DENIED");
  const newNegative = async (callback: () => Promise<unknown>) => {
    await denied(callback);
    newNegativeChecks++;
  };
  try {
    const recover = (credential = recoveryKey) => runExceptionalIdentityOperation("recover", key, credential);
    await newNegative(() => recover(ownerKey));
    await newNegative(() => recover("c".repeat(64)));
    delete process.env.CPIS_RECOVERY_KEY_HASH;
    await newNegative(recover);
    process.env.CPIS_RECOVERY_KEY_HASH = "malformed";
    await newNegative(recover);
    process.env.CPIS_RECOVERY_KEY_HASH = hashKey(ownerKey);
    await newNegative(() => recover(ownerKey));
    process.env.CPIS_RECOVERY_KEY_HASH = hashKey(recoveryKey);
    delete process.env.CPIS_OWNER_API_KEY;
    await newNegative(recover);
    process.env.CPIS_OWNER_API_KEY = "malformed";
    await newNegative(recover);
    process.env.CPIS_OWNER_API_KEY = ownerKey;
    await newNegative(recover);
    await denied(() => authenticateOwner(ownerKey));
    await denied(() => runExceptionalIdentityOperation("initialize", key, ownerKey));
    await runExceptionalIdentityOperation("initialize", key, recoveryKey);
    await newNegative(recover);
    await newNegative(() => runExceptionalIdentityOperation("initialize", key, recoveryKey));
    assert.equal((audit as { performedBy: string }).performedBy, "system:local-recovery-cli");
    assert.equal(Object.hasOwn(audit as object, "previousStatus"), false);
    assert.equal(Object.hasOwn(audit as object, "previousGeneration"), false);
    const first = await authenticateOwner(ownerKey);
    assert.equal(resolveTrustedIdentity(first)?.actorId, key.actorId);
    const forged = {} as AuthorizationContext;
    await assert.rejects(() => identitySecurityService.revoke(key, forged));
    await writeIdentityFence(first, session);
    assert.equal((await identitySecurityService.read(key, first)).generation, 1);
    for (let cycle = 0; cycle < 2; cycle++) {
      const context = await authenticateOwner(ownerKey);
      const revoked = await identitySecurityService.revoke(key, context);
      assert.equal(revoked.generation, cycle * 2 + 2);
      assert.equal((audit as { performedBy: string }).performedBy, key.actorId);
      await denied(() => authenticateOwner(ownerKey));
      await denied(() => identitySecurityService.read(key, context));
      const recovered = await runExceptionalIdentityOperation("recover", key, recoveryKey);
      assert.equal(recovered.generation, cycle * 2 + 3);
      await denied(() => writeIdentityFence(context, session));
    }
    await denied(() => writeIdentityFence(first, session));
    const current = await authenticateOwner(ownerKey);
    failRead = true;
    await assert.rejects(() => authenticateOwner(ownerKey), /Synthetic store failure/);
    failRead = false;
    state = { ...activeState(key), generation: NaN };
    await denied(() => authenticateOwner(ownerKey));
    state = { ...activeState(key), generation: Number.MAX_SAFE_INTEGER };
    await denied(() => authenticateOwner(ownerKey));
    state = { ...activeState(key), generation: 5 };
    retryTransaction = () => {
      state = { ...activeState(key), generation: 7 };
    };
    await denied(() => identitySecurityService.revoke(key, current));
    retryTransaction = undefined;
    state = { ...activeState(key), generation: 5 };
    failAudit = true;
    await assert.rejects(() => identitySecurityService.revoke(key, current), /Synthetic audit failure/);
    failAudit = false;
    state = null;
    await denied(() => runExceptionalIdentityOperation("initialize", key, recoveryKey));
    const updateRepository = guards[5];
    updateRepository.mock.restore();
    const update = mock.method(IdentitySecurity, "findOneAndUpdate", (...args: unknown[]) => {
      assert.deepEqual(args[0], { ...key, status: "active", generation: 1, fenceVersion: 0 });
      assert.deepEqual(args[1], { $inc: { fenceVersion: 1 } });
      assert.equal((args[2] as { session: ClientSession }).session, session);
      return { lean: () => ({ exec: async () => null }) };
    });
    try {
      state = activeState(key);
      const context = await authenticateOwner(ownerKey);
      await denied(() => writeIdentityFence(context, session));
      assert.equal(update.mock.callCount(), 1);
      for (const counters of [
        { generation: Number.MAX_SAFE_INTEGER + 1 },
        { generation: Number.MAX_SAFE_INTEGER },
        { generation: Number.MAX_SAFE_INTEGER - 1 },
        { fenceVersion: Number.MAX_SAFE_INTEGER + 1 },
        { fenceVersion: Number.MAX_SAFE_INTEGER },
        { fenceVersion: Number.MAX_SAFE_INTEGER - 1 },
      ]) {
        await newNegative(() => identitySecurityRepository.update(
          { ...activeState(key), ...counters }, session, "revoked",
        ));
      }
      await newNegative(() => identitySecurityRepository.update(
        { ...activeState(key), fenceVersion: Number.MAX_SAFE_INTEGER - 1 }, session,
      ));
      assert.equal(update.mock.callCount(), 1);
    } finally {
      update.mock.restore();
    }
    assert.equal(guards[0].mock.callCount(), 0);
    console.log("Identity security: focused offline scenarios passed");
    console.log(`New negative checks: ${newNegativeChecks}`);
    console.log(`Security transaction option observations: ${transactionOptionChecks}`);
  } finally {
    guards.forEach((guard) => guard.mock.restore());
  }
}

if (require.main === module) {
  void verify().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
