import { expect, it } from "vitest";
import { createHostSlot } from "./hostSlot";

it("이전 Builder의 해제는 다른 호스트와 새 Builder에 영향을 주지 않는다", () => {
  const read = createHostSlot<object>();
  const write = createHostSlot<object>();
  expect(read.get()).toBeNull();
  const detachOld = read.set({});
  const next = {};
  const detachNext = read.set(next);
  const writer = {};
  write.set(writer);
  detachOld();
  expect(read.get()).toBe(next);
  detachNext();
  expect(read.get()).toBeNull();
  expect(write.get()).toBe(writer);
});
