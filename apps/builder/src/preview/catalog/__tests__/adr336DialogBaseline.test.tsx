/**
 * ADR-336 Phase 4 (G4 「두 대화상자 스냅샷 — 틀」) — the schedule editors' DOM as it stood before the
 * shared frame (HEAD `f822b8be1`): the Gantt's add-task and task editor, the EventCalendar's create
 * and edit forms. Each is a normalized tree (tag · role · class · slot · size · variant · name ·
 * leaf text — no generated ids), so a frame refactor that changes none of them shows 0 differences
 * and 사용자 결정 5 (one date input) shows only its own.
 *
 * `ADR336_WRITE_DIALOGS=1` rewrites the fixture — only at the baseline commit, or with a decided
 * change of an editor (retaken 2026-12-10: the period picker → start · end DatePickers).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { openAdr280Preview } from "./support/adr280Harness";

const fixture = join(
  dirname(fileURLToPath(import.meta.url)),
  "__fixtures__",
  "adr336-dialogs.json",
);

const KEPT = [
  "role",
  "slot",
  "type",
  "aria-label",
  "data-size",
  "data-variant",
  "data-picker",
  "data-granularity",
];

interface Shape {
  tag: string;
  attrs?: Record<string, string>;
  classes?: string;
  text?: string;
  children?: Shape[];
}

/** An element as a tree of its kept facts (generated ids and references left out). */
function shape(element: Element): Shape {
  const attrs: Record<string, string> = {};
  for (const name of KEPT) {
    const value = element.getAttribute(name);
    if (value !== null) attrs[name] = value;
  }
  const classes = [...element.classList]
    .filter((name) => name.startsWith("react-aria-") || !/\d/.test(name))
    .sort()
    .join(" ");
  const children = [...element.children].map(shape);
  const text =
    element.children.length === 0
      ? element.textContent?.trim() || undefined
      : undefined;
  return {
    tag: element.tagName.toLowerCase(),
    ...(Object.keys(attrs).length ? { attrs } : {}),
    ...(classes ? { classes } : {}),
    ...(text ? { text } : {}),
    ...(children.length ? { children } : {}),
  };
}

async function openDialog(
  types: string[],
  open: (doc: ReturnType<typeof within>) => void,
  name: RegExp | string,
) {
  const h = await openAdr280Preview(types);
  try {
    const doc = within(document.body);
    // (A cold run's button is drawn before its lazy press handler — press until it opens.)
    await waitFor(
      () => {
        open(doc);
        expect(doc.getByRole("dialog", { name })).toBeTruthy();
      },
      { timeout: 8000 },
    );
    return shape(doc.getByRole("dialog", { name }));
  } finally {
    h.view.unmount();
  }
}

const CASES: Record<
  string,
  [string[], (doc: ReturnType<typeof within>) => void, RegExp | string]
> = {
  ganttAddTask: [
    ["Gantt"],
    (doc) =>
      fireEvent.click(doc.getAllByRole("button", { name: "Add task" })[0]!),
    "Add task",
  ],
  ganttEditTask: [
    ["Gantt"],
    (doc) =>
      fireEvent.click(
        doc.getAllByRole("button", { name: /^Project brief,/ })[0]!,
      ),
    "Project brief",
  ],
  eventCreate: [
    ["EventCalendar"],
    (doc) => fireEvent.click(doc.getByRole("button", { name: "Create event" })),
    /.*/,
  ],
};

describe("ADR-336 G4 — the schedule editors' DOM baseline", () => {
  for (const [key, [types, open, name]] of Object.entries(CASES))
    it(`keeps the ${key} tree`, async () => {
      const current = await openDialog(types, open, name);
      const fixed = JSON.parse(
        (() => {
          try {
            return readFileSync(fixture, "utf8");
          } catch {
            return "{}";
          }
        })(),
      );
      if (process.env.ADR336_WRITE_DIALOGS === "1") {
        fixed[key] = current;
        writeFileSync(fixture, JSON.stringify(fixed, null, 2) + "\n");
      }
      expect(current).toEqual(fixed[key]);
    }, 30000);
});
