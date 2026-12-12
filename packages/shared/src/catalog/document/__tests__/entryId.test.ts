import { afterEach, describe, expect, it, vi } from "vitest";
import { newCatalogEntryId } from "../entryId";
import { validateCatalogEntry } from "../validation";

afterEach(() => vi.restoreAllMocks());

describe("새 entry의 짧은 opaque ID", () => {
  it.each([0, 248, 252, 255])(
    "첫 byte %i에서도 문법과 난수 128bit가 보존된다",
    (first) => {
      const entropy = Uint8Array.from({ length: 16 }, (_, i) =>
        i === 0 ? first : i,
      );
      vi.spyOn(crypto, "getRandomValues").mockImplementation(
        <T extends ArrayBufferView | null>(array: T): T => {
          if (!(array instanceof Uint8Array))
            throw new Error("Expected 16 bytes");
          expect(array).toHaveLength(16);
          array.set(entropy);
          return array;
        },
      );
      const id = newCatalogEntryId("theme");
      expect(id).toMatch(/^project:theme:[A-Za-z0-9][A-Za-z0-9_-]{21}$/);
      const suffix = id.slice("project:theme:".length);
      const encoded = suffix.slice(1) + suffix[0];
      const decoded = Uint8Array.from(
        atob(encoded.replace(/-/g, "+").replace(/_/g, "/") + "=="),
        (char) => char.charCodeAt(0),
      );
      expect(decoded).toEqual(entropy);
      expect(() =>
        validateCatalogEntry({
          kind: "theme",
          id,
          name: "Theme",
          tokenIds: [],
          preset: {
            tint: "blue",
            neutral: "neutral",
            radius: "md",
            darkMode: "light",
          },
        }),
      ).not.toThrow();
    },
  );

  it("project 주소의 UUID 형식을 유지한다", () => {
    expect(newCatalogEntryId("project")).toMatch(
      /^project:project:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
