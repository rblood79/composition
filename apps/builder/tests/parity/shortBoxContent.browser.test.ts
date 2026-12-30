import { beforeAll, expect, it } from "vitest";

import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";

import {
  diffCase,
  domLeg,
  engineLeg,
  type CaseNode,
  type ParityCase,
  type StyleRecord,
} from "./harness";

/**
 * Content of a box its author made shorter than it: a grid item's own auto rows share the height its row gave
 * it (a GridList 20px high), and a column's items keep the width their column has (a CheckboxGroup 60 × 24).
 */
const node = (
  label: string,
  style: StyleRecord,
  children?: number[],
): CaseNode => ({ label, style, children }) as CaseNode;

/** A list grid of one item, a grid of two lines (`lines` — their style). */
function listCase(
  name: string,
  list: StyleRecord,
  item: StyleRecord,
  lines: StyleRecord,
): ParityCase {
  return {
    name,
    availW: 400,
    availH: 300,
    nodes: [
      node("word", { height: "18px", width: "70px" }),
      node("note", { height: "16px", width: "40px" }),
      node("one", { display: "block", ...lines }, [0]),
      node("two", { display: "block", gridRow: "2", ...lines }, [1]),
      node(
        "item",
        {
          display: "grid",
          alignItems: "center",
          rowGap: "2px",
          paddingTop: "8px",
          paddingRight: "8px",
          paddingBottom: "8px",
          paddingLeft: "8px",
          minHeight: "40px",
          ...item,
        },
        [2, 3],
      ),
      node("list", { display: "grid", width: "200px", ...list }, [4]),
      node("root", { display: "block", width: "400px", height: "300px" }, [5]),
    ],
  };
}

const wrapped = (name: string, group: StyleRecord): ParityCase => {
  const chip = { width: "24px", height: "18px" };
  const button = { display: "inline-flex", columnGap: "10px" };
  return {
    name,
    availW: 400,
    availH: 300,
    nodes: [
      node("mark", { width: "16px", height: "16px", flexShrink: 0 }),
      node("word0", chip),
      node("word1", chip),
      node("words", { display: "flex", flexWrap: "wrap" }, [1, 2]),
      node("button", button, [0, 3]),
      node(
        "item",
        {
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "flex-start",
        },
        [4],
      ),
      node("items", { display: "flex", flexDirection: "column" }, [5]),
      node("label", { width: "50px", height: "30px" }),
      node(
        "group",
        {
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          rowGap: "12px",
          width: "40px",
          ...group,
        },
        [7, 6],
      ),
      node("root", { display: "block", width: "400px", height: "300px" }, [8]),
    ],
  };
};

/** The lines as text leaves (`contentHeight` — the engine's measured line). */
const textLines = (c: ParityCase, extra: StyleRecord): ParityCase => ({
  ...c,
  name: `${c.name} (text)`,
  nodes: c.nodes.map((each) =>
    each.label === "one" || each.label === "two"
      ? ({
          ...each,
          children: undefined,
          text: "a",
          style: {
            ...each.style,
            ...extra,
            width: "70px",
            height: "fit-content",
            font: `10px/${each.label === "one" ? 18 : 16}px sans-serif`,
            contentHeight: each.label === "one" ? 18 : 16,
          },
        } as unknown as CaseNode)
      : each.label === "word" || each.label === "note"
        ? node(each.label, { display: "none" })
        : each,
  ),
});

const CLIP: StyleRecord = { overflowX: "hidden", overflowY: "hidden" };
/** An inline-flex box cut shorter than its item, on a line beside another box (a DropZone 60 × 24). */
const onALine = (name: string, box: StyleRecord): ParityCase => ({
  name,
  availW: 400,
  availH: 300,
  nodes: [
    node("item", { width: "20px", height: "60px", flexShrink: 0 }),
    node(
      "box",
      {
        display: "inline-flex",
        alignItems: "center",
        width: "60px",
        height: "24px",
        ...box,
      },
      [0],
    ),
    node("beside", { display: "inline-block", width: "30px", height: "40px" }),
    node(
      "root",
      { display: "block", width: "400px", fontSize: "0px", lineHeight: 0 },
      [1, 2],
    ),
  ],
});

const CASES = [
  onALine("inline-flex, plain", {}),
  onALine("inline-flex, clipped", CLIP),
  onALine("inline-flex, clipped, item at its start", {
    ...CLIP,
    alignItems: "flex-start",
  }),
  onALine("inline-flex, clipped, item at its end", {
    ...CLIP,
    alignItems: "flex-end",
  }),
  listCase("short list, clipped lines", { height: "20px" }, {}, CLIP),
  listCase("short list, plain lines", { height: "20px" }, {}, {}),
  listCase("tall list", { height: "120px" }, {}, CLIP),
  listCase("list of its content", {}, {}, CLIP),
  listCase("an item of its own height", {}, { height: "30px" }, CLIP),
  listCase("an item of its own height, plain", {}, { height: "30px" }, {}),
  textLines(listCase("short list", { height: "20px" }, {}, CLIP), {}),
  textLines(listCase("list of its content", {}, {}, CLIP), {}),
  wrapped("narrow column", {}),
  wrapped("narrow and short column", { height: "24px" }),
  wrapped("narrow, short and clipped", { height: "24px", ...CLIP }),
];

beforeAll(async () => {
  await initEngineWasm();
});

it.each(CASES.map((c) => [c.name, c] as const))("%s", async (_name, c) => {
  const diffs = diffCase(
    c.nodes,
    domLeg(c.nodes, c.availW),
    engineLeg(c.nodes, c.availW, c.availH),
  );
  expect(diffs).toEqual([]);
});
