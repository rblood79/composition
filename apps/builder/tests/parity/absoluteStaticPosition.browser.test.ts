import { beforeAll, describe, expect, it } from "vitest";

import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";

import { diff, type Node } from "./treeOracle";

/**
 * An absolute box without insets stays at its static position: in a flex container where it would be
 * as the only item (css-flexbox-1 §4.1), in a grid as the only item of an area as large as the
 * content box (css-grid-1 §9.2 — the padding box when the grid itself is the containing block), in a
 * block after what is before it. The engine took the block's
 * answer for all three: a Heading set to absolute in a page body stood below the last slot on the
 * Canvas, at the top in the Preview (2026-12-31). Oracle = the same tree in Chrome.
 */
const CSS_NAME = (key: string) =>
  key
    .replace(/^inset(?=[A-Z])/, "")
    .replace(/^[A-Z]/, (letter) => letter.toLowerCase())
    .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
type Style = Record<string, string>;
const box = (label: string, style: Style, children?: Node[]): Node => ({
  label,
  css: Object.entries(style)
    .map(([key, value]) => `${CSS_NAME(key)}:${value};`)
    .join(""),
  style,
  ...(children ? { children } : {}),
});
const item = (label: string): Node =>
  box(label, { display: "block", width: "40px", height: "30px" });

const tree = (parent: Style, child: Style, { nested = false } = {}): Node => {
  const container = box(
    "parent",
    {
      width: "400px",
      height: "300px",
      paddingTop: "10px",
      paddingLeft: "20px",
      paddingRight: "30px",
      paddingBottom: "5px",
      ...(nested ? { position: "static" } : { position: "relative" }),
      ...parent,
    },
    [
      item("before"),
      box("abs", {
        display: "block",
        position: "absolute",
        width: "60px",
        height: "24px",
        ...child,
      }),
      item("after"),
    ],
  );
  // (The engine takes a track list.)
  const tracks = parent.gridTemplateColumns;
  if (tracks) container.style.gridTemplateColumns = tracks.split(" ");
  return nested
    ? box(
        "cb",
        {
          display: "block",
          position: "relative",
          width: "500px",
          height: "400px",
          paddingTop: "7px",
          paddingLeft: "9px",
        },
        [container],
      )
    : container;
};

const FLEX: Style[] = ["row", "column", "row-reverse", "column-reverse"].map(
  (flexDirection) => ({ display: "flex", flexDirection }),
);
const JUSTIFY = [
  "",
  "flex-start",
  "center",
  "flex-end",
  "space-between",
  "space-around",
  "space-evenly",
];
const ALIGN = ["", "stretch", "flex-start", "center", "flex-end", "baseline"];
const CASES: [string, Node][] = [];
const add = (parent: Style, child: Style = {}, options = {}) =>
  CASES.push([
    [
      ...Object.values(parent),
      "/",
      ...Object.entries(child).map((pair) => pair.join(" ")),
      ...Object.keys(options),
    ].join(" "),
    tree(parent, child, options),
  ]);
for (const flex of FLEX) {
  for (const justifyContent of JUSTIFY)
    add({ ...flex, ...(justifyContent ? { justifyContent } : {}) });
  for (const alignItems of ALIGN)
    add({ ...flex, ...(alignItems ? { alignItems } : {}) });
  for (const alignSelf of ALIGN.slice(1))
    add({ ...flex, alignItems: "center" }, { alignSelf });
  add({ ...flex, flexWrap: "wrap-reverse" });
  add({ ...flex, flexWrap: "wrap-reverse", alignItems: "flex-end" });
  add(
    { ...flex, alignItems: "center", justifyContent: "center" },
    {},
    {
      nested: true,
    },
  );
}
const both: Style = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
add(both, { marginLeft: "10px", marginTop: "6px" });
add(both, { marginLeft: "auto", marginTop: "auto" });
add(both, { insetLeft: "15px" });
add(both, { width: "500px", height: "340px" });
add(both, { width: "100%" });
for (const justifyItems of ["", "stretch", "start", "center", "end"])
  for (const alignItems of ["", "center", "end"])
    add({
      display: "grid",
      gridTemplateColumns: "100px 1fr",
      ...(justifyItems ? { justifyItems } : {}),
      ...(alignItems ? { alignItems } : {}),
    });
for (const self of ["start", "center", "end", "stretch"])
  add(
    { display: "grid", justifyItems: "center", alignItems: "center" },
    { justifySelf: self, alignSelf: self },
  );
add({ display: "grid", justifyContent: "center", alignContent: "end" });
add({ display: "grid", alignItems: "center" }, {}, { nested: true });
add({ display: "block" });
add({ display: "block" }, {}, { nested: true });

describe("위치 없는 absolute 의 정적 위치 — Chrome oracle", () => {
  beforeAll(async () => {
    await initEngineWasm();
  });
  it.each(CASES)("%s", (_name, root) => {
    expect(diff(root, ["parent", "abs"])).toEqual([]);
  });
});
