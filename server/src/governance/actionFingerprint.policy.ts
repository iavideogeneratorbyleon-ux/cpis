import { createHash } from "node:crypto";
import { types } from "node:util";
import type { CreateActionApprovalData } from "../types/actionApproval.types.js";

import {
  isBsonCompatibleParameterKey,
  isWellFormedPersistentString,
} from "./persistentData.policy.js";

const VERSION = "v1";
const MAX_PARAMETER_BYTES = 16 * 1024;
const MAX_PARAMETER_DEPTH = 8;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export type ActionFingerprintInput = Pick<
  CreateActionApprovalData,
  "requestedBy" | "requestedByType" | "project" | "module" | "action" |
  "impact" | "expiresAt"
> & { parameters: unknown };

function isPlainObject(value: unknown): value is object {
  if (value === null || typeof value !== "object" || types.isProxy(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return !Array.isArray(value) &&
    (prototype === Object.prototype || prototype === null);
}

function readOwnValue(object: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
    throw new TypeError("Expected an enumerable JSON data property");
  }
  return descriptor.value;
}

function canonicalParameters(parameters: unknown): string {
  if (!isPlainObject(parameters)) {
    throw new TypeError("Action approval parameters must be a plain JSON object");
  }

  const chunks: string[] = [];
  const ancestors = new Set<object>();
  let bytes = 0;

  function append(chunk: string): void {
    bytes += Buffer.byteLength(chunk, "utf8");
    if (bytes > MAX_PARAMETER_BYTES) {
      throw new RangeError("Action approval parameters exceed 16 KiB");
    }
    chunks.push(chunk);
  }

  function write(value: unknown, depth: number): void {
    if (typeof value === "string" && !isWellFormedPersistentString(value)) {
      throw new TypeError("Malformed Unicode in JSON string");
    }
    if (value === null || typeof value === "boolean" || typeof value === "string") {
      append(JSON.stringify(value));
      return;
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value) || Object.is(value, -0)) {
        throw new TypeError("Unsupported JSON number");
      }
      append(JSON.stringify(value));
      return;
    }
    if (typeof value !== "object" || types.isProxy(value)) {
      throw new TypeError("Unsupported JSON value");
    }
    if (depth > MAX_PARAMETER_DEPTH) {
      throw new RangeError("Action approval parameters exceed nesting depth 8");
    }
    if (ancestors.has(value)) {
      throw new TypeError("Cyclic JSON value");
    }

    ancestors.add(value);
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype ||
          Reflect.ownKeys(value).length !== value.length + 1) {
        throw new TypeError("Expected a dense JSON array without extra properties");
      }
      append("[");
      for (let index = 0; index < value.length; index++) {
        if (index > 0) append(",");
        write(readOwnValue(value, String(index)), depth + 1);
      }
      append("]");
    } else {
      if (!isPlainObject(value)) {
        throw new TypeError("Unsupported JSON object");
      }
      const keys = Reflect.ownKeys(value).map((key) => {
        if (!isBsonCompatibleParameterKey(key) || UNSAFE_KEYS.has(key)) {
          throw new TypeError("Unsafe JSON object key");
        }
        return key;
      }).sort();

      append("{");
      keys.forEach((key, index) => {
        if (index > 0) append(",");
        append(JSON.stringify(key));
        append(":");
        write(readOwnValue(value, key), depth + 1);
      });
      append("}");
    }
    ancestors.delete(value);
  }

  write(parameters, 1);
  return chunks.join("");
}

export function createActionFingerprint(input: ActionFingerprintInput): string {
  const fields = [
    ["action", input.action],
    ["expiresAt", new Date(Date.prototype.getTime.call(input.expiresAt)).toISOString()],
    ["impact", input.impact],
    ["module", input.module],
    ["project", input.project],
    ["requestedBy", input.requestedBy],
    ["requestedByType", input.requestedByType],
  ];

  const members = fields.map(([key, value]) => {
    if (!isWellFormedPersistentString(value)) {
      throw new TypeError("Action fingerprint fields must be well-formed strings");
    }
    return JSON.stringify(key) + ":" + JSON.stringify(value);
  });
  members.splice(4, 0, '"parameters":' + canonicalParameters(input.parameters));
  members.push('"version":' + JSON.stringify(VERSION));

  const digest = createHash("sha256")
    .update("{" + members.join(",") + "}", "utf8")
    .digest("hex");

  return VERSION + ":" + digest;
}
