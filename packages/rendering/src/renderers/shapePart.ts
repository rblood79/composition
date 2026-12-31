import type { ShapeBase } from "../types/shape.types";

/** Name the part the shapes from `from` on draw (`ShapeBase.part`). */
export function namePart<T extends ShapeBase>(
  shapes: T[],
  part: string,
  from = 0,
): T[] {
  for (let index = from; index < shapes.length; index += 1)
    shapes[index]!.part = part;
  return shapes;
}
