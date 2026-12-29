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
 * A `height: auto` grid whose item is a wrapping flex row (a side-labelled TagGroup: the chips beside the label).
 * Its rows are its content's height — never the room the grid was given, wherever the grid stands.
 */
const node = (
  label: string,
  style: StyleRecord,
  children?: number[],
): CaseNode => ({ label, style, children }) as CaseNode;

const ABSOLUTE: StyleRecord = { position: "absolute" };
const COLUMN: StyleRecord = { display: "flex", flexDirection: "column" };

function wrapCase(
  name: string,
  parent: StyleRecord,
  grid: StyleRecord,
  list: StyleRecord = {},
): ParityCase {
  const chip = { width: "60px", height: "32px" };
  return {
    name,
    availW: 600,
    availH: 500,
    nodes: [
      node("label", { width: "40px", height: "18px", gridColumn: "1" }),
      node("chip0", chip),
      node("chip1", chip),
      node(
        "list",
        {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gridColumn: "2",
          minWidth: "0px",
          ...list,
        },
        [1, 2],
      ),
      node(
        "grid",
        {
          display: "grid",
          gridTemplateColumns: ["auto", "minmax(0, 1fr)"],
          alignItems: "start",
          width: "300px",
          ...grid,
        },
        [0, 3],
      ),
      node("root", { width: "600px", height: "500px", ...parent }, [4]),
    ],
  };
}

const FULL: StyleRecord = { height: "100%", minHeight: "32px" };
const CASES = [
  wrapCase("absolute", { display: "block", position: "relative" }, ABSOLUTE),
  wrapCase("in a block", { display: "block" }, {}),
  wrapCase("in a flex column", COLUMN, {}),
  wrapCase("in a flex row", { display: "flex" }, {}),
  wrapCase("stretched items", { display: "block" }, { alignItems: "stretch" }),
  wrapCase(
    "absolute, no wrap",
    { display: "block", position: "relative" },
    ABSOLUTE,
    {
      flexWrap: "nowrap",
    },
  ),
  wrapCase(
    "two lines, absolute",
    { display: "block", position: "relative" },
    {
      ...ABSOLUTE,
      width: "120px",
    },
  ),
  // (`height: 100%` in a row the content makes: its content's height while the row is measured.)
  wrapCase(
    "100%, absolute",
    { display: "block", position: "relative" },
    ABSOLUTE,
    FULL,
  ),
  wrapCase("100%, in a block", { display: "block" }, {}, FULL),
  wrapCase("100%, in a flex column", COLUMN, {}, FULL),
  wrapCase(
    "100%, in a flex row",
    { display: "flex", alignItems: "start" },
    {},
    FULL,
  ),
  wrapCase("100%, stretched by a flex row", { display: "flex" }, {}, FULL),
  wrapCase(
    "100%, a grid of its own height",
    { display: "block" },
    { height: "120px" },
    FULL,
  ),
  wrapCase(
    "100%, one of two auto rows of its own height",
    { display: "block" },
    {
      height: "120px",
      gridTemplateColumns: ["1fr"],
      gridTemplateRows: ["auto", "auto"],
    },
    { ...FULL, gridColumn: "1" },
  ),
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
