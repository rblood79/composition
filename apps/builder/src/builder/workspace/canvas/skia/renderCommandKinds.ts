/**
 * The kinds of a render command (`RenderCommand.type`). `renderCommands.ts` writes the stream; the
 * patch · splice · translate · warm-up walks read it by the same numbers. No imports here — those
 * files and `renderCommands.ts` import each other's types.
 */
export const CMD_ELEMENT_BEGIN = 0 as const;
export const CMD_DRAW = 1 as const;
export const CMD_CHILDREN_BEGIN = 2 as const;
export const CMD_CHILDREN_END = 3 as const;
export const CMD_ELEMENT_END = 4 as const;
