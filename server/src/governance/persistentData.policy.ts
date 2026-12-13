// In Unicode mode, a surrogate range matches only unpaired surrogates.
const UNPAIRED_SURROGATE = /[\uD800-\uDFFF]/u;

export function isWellFormedPersistentString(value: unknown): value is string {
  return typeof value === "string" && !UNPAIRED_SURROGATE.test(value);
}

export function isBsonCompatibleParameterKey(value: unknown): value is string {
  return isWellFormedPersistentString(value) && !value.includes("\u0000");
}
