export const isNodeSource = (id: string) => id.startsWith("project:node:");
export const sameIds = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length &&
  left.every((id, index) => id === right[index]);
