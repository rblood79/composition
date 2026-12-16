/** Structured values have no literal default and are filled by reference. */
export const catalogStructuredVariableType = (type: string) =>
  type === "object" || type === "array";

/** Extract the id of a `!var.<id>[.path]` reference. */
export const variableIdOf = (ref: string) =>
  ref.slice("!var.".length).split(".")[0] ?? "";
