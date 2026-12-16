/** Set an authored field without widening its literal write kind. */
export const set = <T>(value: T) => ({ kind: "set" as const, value });
