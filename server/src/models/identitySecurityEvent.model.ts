import { Schema, model } from "mongoose";
import { ACTOR_TYPES } from "../types/identity.types.js";
import { SECURITY_STATUSES, isSecurityCounter } from "../types/identitySecurity.types.js";
import { SECURITY_EVENT_TYPES } from "../types/identitySecurityEvent.types.js";

const schema = new Schema({
  subjectActorId: { type: String, required: true },
  subjectActorType: { type: String, enum: ACTOR_TYPES, required: true },
  eventType: { type: String, enum: SECURITY_EVENT_TYPES, required: true },
  performedBy: { type: String, required: true },
  authorityType: { type: String, enum: ["ordinary", "exceptional"], required: true },
  previousStatus: { type: String, enum: SECURITY_STATUSES },
  newStatus: { type: String, enum: SECURITY_STATUSES, required: true },
  previousGeneration: { type: Number, validate: (value: unknown) => isSecurityCounter(value) },
  newGeneration: { type: Number, validate: (value: unknown) => isSecurityCounter(value), required: true },
  occurredAt: { type: Date, required: true },
}, { collection: "identity_security_events", strict: "throw", versionKey: false });

export const IdentitySecurityEvent = model("IdentitySecurityEvent", schema);
