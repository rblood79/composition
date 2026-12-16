import { expect, it } from "vitest";
import { LOCALE_STORAGE_KEY } from "../../../i18n/locales";
import { reduceDataOps } from "./dataChange";

it("resolves table errors in the selected language without losing the identifier", () => {
  const previous = localStorage.getItem(LOCALE_STORAGE_KEY);
  try {
    const remove = () =>
      reduceDataOps(
        new Map(),
        [{ op: "delete_collection", collectionId: "orders" }],
        {},
      );
    localStorage.setItem(LOCALE_STORAGE_KEY, "ko-KR");
    expect(remove).toThrow("테이블을 찾을 수 없습니다: orders");
    localStorage.setItem(LOCALE_STORAGE_KEY, "en-US");
    expect(remove).toThrow("Table not found: orders");
  } finally {
    if (previous === null) localStorage.removeItem(LOCALE_STORAGE_KEY);
    else localStorage.setItem(LOCALE_STORAGE_KEY, previous);
  }
});
