import type { ClientSession, InferSchemaType } from "mongoose";
import { IdentitySecurityEvent } from "../models/identitySecurityEvent.model.js";
import type { IdentityKey } from "../types/identitySecurity.types.js";

type SecurityEvent = InferSchemaType<typeof IdentitySecurityEvent.schema>;

export const identitySecurityEventRepository = {
  async hasHistory(key: IdentityKey, session: ClientSession) {
    return Boolean(await IdentitySecurityEvent.exists({
      subjectActorId: key.actorId, subjectActorType: key.actorType,
    }).collation({ locale: "simple" }).session(session));
  },

  async create(event: SecurityEvent, session: ClientSession) {
    if (!session.inTransaction()) throw new Error("Identity security audit requires an active transaction");
    await IdentitySecurityEvent.create([event], { session });
  },
};
