/**
 * ADR-341 Phase 1 (G1) — Code 보기의 데이터 파일 왕복: 필드 의미 정의가 코드로 나가고 Apply 로
 * 그대로 돌아온다. 단위 필드 · 객체의 제목 필드 · 표의 제목 필드는 코드에서 key 로 보이고 id 로
 * 되돌아온다 (하위 필드의 id 도 key 로 지킨다 — 객체의 제목 필드가 가리킨다).
 */
import { describe, expect, it, vi } from "vitest";

// (The plan's command writes the entry; the test reads what it would write.)
const written: { entry?: unknown } = {};
vi.mock(
  "../../../../../../packages/shared/src/catalog/commands/data",
  async (load) => {
    const actual = await load<Record<string, unknown>>();
    return {
      ...actual,
      updateCollection: (input: { entry: unknown }) => {
        written.entry = input.entry;
        return () => ({ label: "update", ops: [] });
      },
    };
  },
);
import { generateCollectionFile } from "../../../../../../packages/shared/src/codeView/files/definitions";
import type {
  CatalogEntry,
  CollectionEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { planCodeViewCollection } from "../codeViewData";

const entry: CollectionEntry = {
  kind: "collection",
  id: "data:collection:parts",
  name: "parts",
  schema: [
    {
      id: "f-name",
      key: "name",
      type: "string",
      visibility: "list",
      semantic: { name: "업무 이름", version: "1", source: "내부 표준" },
    },
    {
      id: "f-alias",
      key: "alias",
      type: "string",
      sharedDefinition: { collectionId: "parts", fieldId: "f-name" },
    },
    {
      id: "f-status",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "사용 가능", tone: "positive" },
        { value: "H", label: "폐기", color: "brown", inactive: true },
      ],
      filterable: true,
    },
    {
      id: "f-qty",
      key: "qty",
      type: "number",
      numberFormat: { maximumFractionDigits: 1 },
      unit: { fieldId: "f-uom" },
      aggregate: "sum",
    },
    { id: "f-uom", key: "uom", type: "string", role: "identifier" },
    // (A computed field with a meaning key after its formula — the order survives the round trip.)
    {
      id: "f-total",
      key: "total",
      type: "number",
      formula: "'f-qty' * 2",
      numberFormat: { style: "percent" },
      aggregate: "mean",
    },
    {
      id: "f-site",
      key: "site",
      type: "object",
      titleField: "f-site-name",
      children: [
        { id: "f-site-code", key: "code", type: "string" },
        { id: "f-site-name", key: "name", type: "string" },
      ],
    },
  ],
  mockData: [{ name: "a", status: "A", qty: 1, uom: "kg" }],
  useMockData: true,
  titleField: "f-status",
};

const readerOf = (entries: CatalogEntry[]) => {
  const map = new Map<string, CatalogEntry>(
    entries.map((item) => [item.id, item]),
  );
  return { getEntry: (id: string) => map.get(id) } as never;
};
const plan = (edited: string) => {
  const rejected: string[] = [];
  const commands = planCodeViewCollection({
    reader: readerOf([entry]),
    id: entry.id,
    name: entry.name,
    edited,
    reject: (_from, reason, detail) => {
      rejected.push(`${reason}:${detail ?? ""}`);
    },
  });
  return { commands, rejected };
};

describe("ADR-341 Phase 1 — Code 보기 데이터 파일 왕복", () => {
  it("코드는 단위 · 제목 필드를 key 로 보인다", () => {
    const { code } = generateCollectionFile({
      reader: readerOf([entry]),
      id: entry.id,
    });
    expect(code).toContain("unit: {field: 'uom'}");
    expect(code).toMatch(/titleField: 'name'/); // (객체의 제목 필드 — 하위 key)
    expect(code).toMatch(/titleField: 'status'/); // (표의 제목 필드 — settings)
    expect(code).toContain("options");
  });

  it("고치지 않은 코드의 Apply 는 명령 0 (같은 entry)", () => {
    const { code } = generateCollectionFile({
      reader: readerOf([entry]),
      id: entry.id,
    });
    const { commands, rejected } = plan(code);
    expect(rejected).toEqual([]);
    expect(commands).toEqual([]);
  });

  it("코드에서 key 를 바꾸면 id 로 되돌아온다", () => {
    const { code } = generateCollectionFile({
      reader: readerOf([entry]),
      id: entry.id,
    });
    const edited = code
      .replace(/titleField: 'status'/, "titleField: 'name'")
      .replace(
        /titleField: 'name'(?=[^]*titleField: 'name')/,
        "titleField: 'code'",
      );
    const { commands, rejected } = plan(edited);
    expect(rejected).toEqual([]);
    expect(commands).toHaveLength(1);
    const entryOut = written.entry as CollectionEntry | undefined;
    expect(entryOut?.titleField).toBe("f-name");
    const site = entryOut?.schema.find((field) => field.id === "f-site");
    expect(site?.titleField).toBe("f-site-code");
    expect(site?.children?.map((child) => child.id)).toEqual([
      "f-site-code",
      "f-site-name",
    ]);
    expect(
      entryOut?.schema.find((field) => field.id === "f-qty")?.unit,
    ).toEqual({
      fieldId: "f-uom",
    });
  });

  it("같은 편집에서 더한 필드를 단위 · 표의 제목으로 가리켜도 id 로 저장된다 (판독 MEDIUM)", () => {
    const { code } = generateCollectionFile({
      reader: readerOf([entry]),
      id: entry.id,
    });
    const edited = code
      .replace("unit: {field: 'uom'}", "unit: {field: 'pack'}")
      .replace("titleField: 'status'", "titleField: 'pack'")
      .replace(
        "export const fields = [",
        "export const fields = [\n  {key: 'pack', type: 'string'},",
      );
    const { commands, rejected } = plan(edited);
    expect(rejected).toEqual([]);
    expect(commands).toHaveLength(1);
    const out = written.entry as CollectionEntry;
    const pack = out.schema.find((field) => field.key === "pack")!;
    expect(pack.id).toMatch(/^f-/);
    expect(out.schema.find((field) => field.key === "qty")?.unit).toEqual({
      fieldId: pack.id,
    });
    expect(out.titleField).toBe(pack.id);
  });
});
