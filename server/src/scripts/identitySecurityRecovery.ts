import mongoose from "mongoose";
import { ACTOR_TYPES, type ActorType } from "../types/identity.types.js";
import { assertIdentityKey } from "../governance/identitySecurity.policy.js";
import { connectDatabase } from "../config/database.js";
import { assertExceptionalRecoveryCredential, runExceptionalIdentityOperation } from "../services/identitySecurity.service.js";

async function readSecret(): Promise<string> {
  const { stdin, stderr } = process;
  if (!stdin.isTTY || !stderr.isTTY || stdin.isRaw) throw new Error("A private interactive terminal is required");
  const secret: number[] = [];
  stdin.setRawMode(true);
  try {
    stderr.write("Recovery credential: ");
    for await (const chunk of stdin) {
      for (const byte of chunk as Buffer) {
        if (byte === 3 || byte === 4) throw new Error("Recovery cancelled");
        if (byte === 10 || byte === 13) return Buffer.from(secret).toString("ascii");
        if (byte === 127 || byte === 8) secret.pop();
        else {
          if (secret.length >= 64 || !((byte >= 48 && byte <= 57) || (byte >= 97 && byte <= 102))) {
            throw new Error("Invalid recovery credential");
          }
          secret.push(byte);
        }
      }
    }
    throw new Error("Recovery input interrupted");
  } finally {
    secret.fill(0);
    stdin.setRawMode(false);
    stdin.pause();
    stderr.write("\n");
  }
}

async function main() {
  const [operation, actorType, actorId, ...extra] = process.argv.slice(2);
  if (extra.length || (operation !== "initialize" && operation !== "recover") ||
      !ACTOR_TYPES.includes(actorType as ActorType)) throw new Error("Invalid recovery arguments");
  const key = { actorType: actorType as ActorType, actorId };
  assertIdentityKey(key);
  const credential = await readSecret();
  assertExceptionalRecoveryCredential(credential);
  try {
    await connectDatabase();
    await runExceptionalIdentityOperation(operation, key, credential);
    process.stdout.write("Identity security operation completed.\n");
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch(() => {
  process.stderr.write("Identity recovery failed or could not be confirmed.\n");
  process.exitCode = 1;
});
