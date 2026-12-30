import { act } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  setFields,
  setWholeField,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  setAssetUrlResolver,
  type AssetRef,
} from "../../../../../../packages/shared/src/utils/assetRef";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * An uploaded picture's bytes are ready after the document names it (`asset:` — ADR-235): the Preview drew
 * an empty box until the element was edited again (2026-12-30: Image · Avatar · an image fill).
 */
const REF = `asset:sha256-${"a".repeat(64)}` as AssetRef;
afterEach(() => setAssetUrlResolver(null));

it("Image · Avatar · an image fill show the picture once it is ready", async () => {
  let ready = false;
  const told = new Set<() => void>();
  setAssetUrlResolver({
    resolveSync: () => (ready ? "blob:test/picture" : null),
    ensure: async () => {},
    subscribe: (listener) => {
      told.add(listener);
      return () => told.delete(listener);
    },
  });
  const h = await openAdr280Preview(["Image", "Avatar", "Card"]);
  const target = (index: number) => ({
    kind: "node" as const,
    id: h.ids[index]!,
  });
  h.workspace.execute(
    setFields({
      targets: [target(0), target(1)],
      props: { src: { kind: "set", value: REF } },
    }),
  );
  h.workspace.execute(
    setWholeField({
      targets: [target(2)],
      field: "fills",
      value: [
        {
          id: "f",
          kind: "image",
          url: REF,
          mode: "fill",
          enabled: true,
          opacity: 1,
          blendMode: "normal",
        },
      ],
    }),
  );
  h.flush();
  const pictures = () =>
    document.querySelectorAll('img[src="blob:test/picture"]').length;
  const fill = () => document.body.innerHTML.includes("url(");
  expect(pictures()).toBe(0);
  expect(fill()).toBe(false);
  ready = true;
  act(() => told.forEach((tell) => tell()));
  expect(pictures()).toBe(2);
  expect(fill()).toBe(true);
});
