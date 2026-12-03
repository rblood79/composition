import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { COMMON_ARRAY_FIELDS, resolveResponseData } from "./responseData";

/**
 * Property (66f9cb28b D1 — an API endpoint's rows): a response that is a list of rows gives those
 * rows whatever data path the endpoint names (the old default `data` made a top-level array
 * "Success" with no rows); a path that reaches a list gives that list; an object holding its rows
 * under a usual key (`results` · `data` · `items` …) gives them, with the path found.
 */
const rows = fc.array(
  fc.dictionary(fc.string({ maxLength: 4 }), fc.jsonValue()),
  {
    minLength: 1,
    maxLength: 3,
  },
);
const path = fc.constantFrom(
  "",
  "data",
  "results",
  "a.b",
  " data ",
  "payload.items",
);

describe("resolveResponseData — finds the rows (property)", () => {
  it("a top-level list is the rows whatever the path names", () => {
    fc.assert(
      fc.property(rows, path, (list, dataPath) => {
        expect(resolveResponseData(list, dataPath).data).toBe(list);
      }),
    );
  });

  it("a path that reaches a list gives that list", () => {
    fc.assert(
      fc.property(
        rows,
        fc.array(fc.constantFrom("a", "b", "data", "x"), {
          minLength: 1,
          maxLength: 3,
        }),
        (list, steps) => {
          const response = steps.reduceRight<unknown>(
            (inner, key) => ({ [key]: inner }),
            list,
          );
          const found = resolveResponseData(response, steps.join("."));
          expect(found.data).toBe(list);
          expect(found.resolvedPath).toBe(steps.join("."));
          expect(found.autoDetected).toBe(false);
        },
      ),
    );
  });

  it("an object's rows under a usual key are found, with the path", () => {
    fc.assert(
      fc.property(
        rows,
        fc.constantFrom(...COMMON_ARRAY_FIELDS),
        fc.dictionary(fc.constantFrom("meta", "count", "next"), fc.jsonValue()),
        path,
        (list, field, rest, dataPath) => {
          const response = { ...rest, [field]: list };
          const found = resolveResponseData(response, dataPath);
          // (The path named reaches it, or it is found under its usual key.)
          expect(found.data).toBe(list);
          if (dataPath.trim() !== field) {
            expect(found.resolvedPath).toBe(field);
            expect(found.autoDetected).toBe(true);
          }
        },
      ),
    );
  });
});
