import { Schema, model } from "mongoose";
import { ACTOR_TYPES } from "../types/identity.types.js";
import { SECURITY_STATUSES, isSecurityCounter, type IdentitySecurityState } from "../types/identitySecurity.types.js";

const schema = new Schema<IdentitySecurityState>({
  actorId: { type: String, required: true, immutable: true },
  actorType: { type: String, enum: ACTOR_TYPES, required: true, immutable: true },
  status: { type: String, enum: SECURITY_STATUSES, required: true },
  generation: { type: Number, validate: (value: unknown) => isSecurityCounter(value), required: true },
  fenceVersion: { type: Number, validate: (value: unknown) => isSecurityCounter(value, 0), required: true },
}, {
  collection: "identity_security_states", timestamps: true, strict: "throw", versionKey: false,
});

schema.index({ actorType: 1, actorId: 1 }, { unique: true, collation: { locale: "simple" } });
export const IdentitySecurity = model("IdentitySecurity", schema);
