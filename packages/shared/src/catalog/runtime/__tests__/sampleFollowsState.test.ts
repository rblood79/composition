import { expect, it } from "vitest";
import { CAROUSEL_DEFINITION } from "../../document/carouselOrigins";
import { REUSABLE_ORIGIN_DEFINITIONS } from "../../document/generated/reusableOriginLibrary";
import { isSampleStatePart } from "../originViewNode";

const definition = (name: string) =>
  REUSABLE_ORIGIN_DEFINITIONS.find((item) => item.name === name);

it("a Library sample follows only the parts its definition marks `sampleFollows`", () => {
  // The TextField's password button stands for `type=password` — a state of the sample itself.
  expect(isSampleStatePart(definition("TextField"), "passwordToggle")).toBe(
    true,
  );
  // A key that is a `bindingMaps` key without the mark is a slot the sample leaves empty: the
  // sample shows the origin's full template (Carousel autoplay · indicators).
  expect(isSampleStatePart(CAROUSEL_DEFINITION, "autoplayShown")).toBe(false);
  expect(isSampleStatePart(definition("TextField"), "unknown")).toBe(false);
  expect(isSampleStatePart(undefined, "passwordToggle")).toBe(false);
});
