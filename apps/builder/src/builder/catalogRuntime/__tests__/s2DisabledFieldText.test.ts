import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { resolveToken, type TokenRef } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import type { CatalogTextMeasure } from "../compositionRoot";
import { catalogCanvasNodeData } from "../canvasBinding";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";

const BODY = "project:node:home-body" as NodeId;

const measure: CatalogTextMeasure = (value, font) => ({
  width: value.length * font.fontSize * 0.5,
  exactWidth: value.length * font.fontSize * 0.5,
  minWidth: value.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

async function place(
  type: string,
  props: Record<string, unknown>,
  textMeasure?: CatalogTextMeasure,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:disabled-text" as EntryId<"project">,
        name: "disabled text",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `disabled-text-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
      ...(textMeasure ? { textMeasure } : {}),
    },
  );
  workspace.execute(
    catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        records: workspace.root.domInputs,
        selection: () => [],
        itemOfRecord: (id) => workspace.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: BODY }),
        newId: workspace.newId,
      },
      type,
      props,
    )!,
  );
  return workspace;
}

async function fieldText(
  type: string,
  input: string,
  props: Record<string, unknown>,
) {
  const { root } = await place(type, props);
  const record = [...root.canvasInputs.values()].find(
    (r) => root.typeOf(r) === input,
  )!;
  const find = (d: SkiaNodeData): SkiaNodeData["text"] | undefined =>
    d.text ?? (d.children ?? []).map(find).find(Boolean);
  const text = find(catalogCanvasNodeData(root, record.id))!;
  return Array.from(text.color as ArrayLike<number>);
}

describe("disabled field 의 입력 글자 — Canvas 도 disabled-content 색", () => {
  for (const [type, input, value] of [
    ["TextField", "Input", "Hello"],
    ["TokenField", "TokenInput", "Hello"],
    ["DateField", "DateInput", "2026-11-23"],
  ] as const) {
    it(`${type}: 값 글자가 disabled 에서 휴지 색과 다르다`, async () => {
      const rest = await fieldText(type, input, { value });
      const off = await fieldText(type, input, { value, isDisabled: true });
      expect(off).not.toEqual(rest);
      // the Input rule's `isDisabled` branch — `{color.disabled-content}`, the DOM's `[data-disabled]`
      const hex = String(
        resolveToken("{color.disabled-content}" as TokenRef, "light"),
      );
      const rgb = [1, 3, 5].map((i) =>
        Number.parseInt(hex.slice(i, i + 2), 16),
      );
      expect(off.slice(0, 3).map((c) => Math.round(c * 255))).toEqual(rgb);
    });
  }
});

describe("disabled DateSegment 글자 — DOM 도 같은 disabled-content (color-mix 파생식 아님)", () => {
  it("DateInput 의 조각 delegation `[data-disabled]` 색 = Input rule 의 disabled 글자 변수", async () => {
    const { COMPONENT_RULES_TABLE } =
      await import("../../../../../../packages/shared/src/catalog/generated/componentRulesTable");
    const { tokenToCSSVar } = await import("@composition/rendering");
    const delegation = (
      COMPONENT_RULES_TABLE.DateInput as unknown as {
        structure: {
          composition: {
            delegation: {
              childSelector: string;
              states?: Record<string, Record<string, string>>;
            }[];
          };
        };
      }
    ).structure.composition.delegation.find(
      (d) => d.childSelector === ".react-aria-DateSegment",
    )!;
    expect(delegation.states?.["[data-disabled]"]?.color).toBe(
      tokenToCSSVar("{color.disabled-content}" as TokenRef),
    );
  });
});

describe("빈 DateSegment — disabled 는 색 한 번, invalid 는 글자를 바꾸지 않는다 (S2 `dateSegment`)", () => {
  for (const type of [
    "DateField",
    "TimeField",
    "DatePicker",
    "DateRangePicker",
  ])
    it(type, async () => {
      const workspace = await place(type, {}, measure);
      const field = [...workspace.root.domInputs.values()].find(
        (record) => workspace.root.typeOf(record) === type,
      )!;
      const placeholder = () => {
        const { root } = workspace;
        const input = [...root.canvasInputs.values()].find(
          (record) => root.typeOf(record) === "DateInput",
        )!;
        return root.dateSegmentPaint(input.id)?.placeholder;
      };
      const write = (key: string, value: boolean) =>
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: field.sourceId as NodeId }],
            props: { [key]: { kind: "set", value } },
          }),
        );
      const rest = placeholder();
      expect(rest).toMatchObject({ color: "var(--fg-muted)", opacity: 0.6 });
      write("isDisabled", true);
      expect(placeholder()).toEqual({
        color: "var(--fg-disabled)",
        opacity: 1,
      });
      write("isDisabled", false);
      write("isInvalid", true);
      expect(placeholder()).toEqual(rest);
    });

  it("DOM 조각 상태에 invalid 색이 없다", async () => {
    const { COMPONENT_RULES_TABLE } =
      await import("../../../../../../packages/shared/src/catalog/generated/componentRulesTable");
    expect(
      JSON.stringify(COMPONENT_RULES_TABLE.DateInput.structure?.composition),
    ).not.toContain("[data-invalid]");
  });
});
