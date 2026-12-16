import type { ClientSession } from "mongoose";
import { IdentitySecurity } from "../models/identitySecurity.model.js";
import { assertSecurityState, securityDenied } from "../governance/identitySecurity.policy.js";
import type { IdentityKey, IdentitySecurityState, IdentitySecurityStatus } from "../types/identitySecurity.types.js";

const collation = { locale: "simple" };

export const identitySecurityRepository = {
  async find(key: IdentityKey, session?: ClientSession) {
    const query = IdentitySecurity.find(key).collation(collation).limit(2);
    const matches = await (session ? query.session(session)
      : query.read("primary").readConcern("linearizable").maxTimeMS(5000)).lean().exec();
    if (matches.length > 1) throw new Error("Duplicate identity security state");
    return matches[0] ?? null;
  },

  async assertUniqueIndex() {
    const indexes = await IdentitySecurity.listIndexes();
    if (!indexes.some((index) =>
      index.unique === true && !index.sparse && !index.partialFilterExpression &&
      (!index.collation || index.collation.locale === "simple") &&
      Object.keys(index.key).join(",") === "actorType,actorId" &&
      index.key.actorType === 1 && index.key.actorId === 1
    )) throw new Error("Identity security unique index is required");
  },

  async create(key: IdentityKey, session: ClientSession) {
    if (!session.inTransaction()) throw new Error("Identity security requires an active transaction");
    const [state] = await IdentitySecurity.create([
      { ...key, generation: 1, fenceVersion: 0, status: "active" },
    ], { session });
    return state.toObject();
  },

  async update(state: IdentitySecurityState, session: ClientSession, nextStatus?: IdentitySecurityStatus) {
    if (!session.inTransaction()) throw new Error("Identity security requires an active transaction");
    assertSecurityState(state, state);
    const exhausted = Number.MAX_SAFE_INTEGER;
    if (state.fenceVersion >= exhausted - 1 ||
        state.generation >= exhausted - (nextStatus ? 1 : 0)) throw securityDenied();

    return IdentitySecurity.findOneAndUpdate({
      actorType: state.actorType, actorId: state.actorId, status: state.status,
      generation: state.generation, fenceVersion: state.fenceVersion,
    }, {
      $inc: nextStatus ? { fenceVersion: 1, generation: 1 } : { fenceVersion: 1 },
      ...(nextStatus ? { $set: { status: nextStatus } } : {}),
    }, { session, returnDocument: "after", collation }).lean().exec();
  },
};
