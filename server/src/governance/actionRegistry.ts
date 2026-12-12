export const REGISTERED_ACTIONS = Object.freeze([
  "cpis.verification.noop",
] as const);

export type RegisteredAction =
  (typeof REGISTERED_ACTIONS)[number];

export function isRegisteredAction(
  action: unknown
): action is RegisteredAction {
  if (typeof action !== "string") {
    return false;
  }

  return REGISTERED_ACTIONS.some(
    (registeredAction) =>
      registeredAction === action
  );
}
