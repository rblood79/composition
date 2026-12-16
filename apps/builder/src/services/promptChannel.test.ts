import { expect, it } from "vitest";
import { createPromptChannel } from "./promptChannel";

it("cancels only the previous request on the same channel and allows synchronous answers", async () => {
  const a = createPromptChannel<string, boolean>(false);
  const b = createPromptChannel<string, boolean>(false);
  const seen: (string | null)[] = [];
  const unsubscribe = a.subscribe((value) => {
    seen.push(value);
    if (value === "second") a.resolve(true);
  });
  const first = a.request("first");
  const other = b.request("other");
  const second = a.request("second");
  b.resolve(true);
  expect(await Promise.all([first, second, other])).toEqual([
    false,
    true,
    true,
  ]);
  expect(seen).toEqual([null, "first", "second", null]);
  unsubscribe();
  expect(a.hasHost()).toBe(false);
});
