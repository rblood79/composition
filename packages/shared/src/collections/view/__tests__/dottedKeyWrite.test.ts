import { afterEach, describe, expect, it } from "vitest";

import { runViewQueries, viewRunSchema } from "../evaluate";

const group = (key: string) =>
  runViewQueries([Object.fromEntries([[key, "x"]])], {
    queries: [
      {
        where: { kind: "group", id: "g", op: "and", items: [] },
        groupBy: [["data:field:f1"]],
      },
    ],
    schema: viewRunSchema([{ id: "f1", key }] as never),
    resolve: (value: unknown) => ({ value }),
  } as never);

describe("grouping by a field whose key names a prototype", () => {
  afterEach(() => {
    delete (Object.prototype as Record<string, unknown>).polluted;
  });

  it.each(["__proto__.polluted", "a.__proto__.polluted"])(
    "%s writes no shared prototype",
    (key) => {
      group(key);
      expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
    },
  );
});
