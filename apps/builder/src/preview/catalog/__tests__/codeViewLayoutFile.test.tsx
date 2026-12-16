import { afterEach, describe, expect, it, vi } from "vitest";
import { applyLayout } from "../../../../../../packages/shared/src/catalog/commands";
import type { ProjectEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import {
  codeViewFileTree,
  generateCodeViewFile,
} from "../../../../../../packages/shared/src/codeView/files/tree";
import {
  catalogCodeViewFileBaseline,
  catalogCodeViewProjectApply,
  catalogCodeViewProjectPlan,
  catalogCodeViewProjectSession,
} from "../../../builder/catalogRuntime/codeViewApply";
import { catalogNewLayoutCommand } from "../../../builder/catalogRuntime/layouts";
import { HOME, openAdr296 } from "./support/adr296Harness";

/** A layout is a file of the code view — the one `App.tsx` imports for its routes. */
afterEach(() => vi.restoreAllMocks());

async function open(name = "Layout") {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr296();
  h.run(catalogNewLayoutCommand(name, h.workspace.newId));
  const definitionId = (
    h.graph().getEntry(h.graph().projectId) as ProjectEntry
  ).definitionIds.at(-1)!;
  h.run(applyLayout({ pageId: HOME, definitionId, newId: h.workspace.newId }));
  const code = (path: string) => {
    const file = codeViewFileTree(h.graph()).find((item) => item.path === path);
    expect(file, path).toBeDefined();
    return generateCodeViewFile({
      reader: h.graph() as never,
      file: file!,
      collections: [],
    }).code;
  };
  return { h, definitionId, code };
}

describe("the layout's file", () => {
  it("is every `./components/*` file App.tsx imports", async () => {
    const { code } = await open("Page shell");
    const imports = [
      ...code("src/App.tsx").matchAll(
        /import (\w+) from '\.\/(components\/\w+)'/g,
      ),
    ];
    expect(imports.length).toBeGreaterThan(0);
    for (const [, name, path] of imports)
      expect(code(`src/${path}.tsx`)).toContain(
        `export default function ${name}()`,
      );
  });

  it("shows the layout's structure with the pages' place", async () => {
    const { code } = await open();
    const file = code("src/components/Layout.tsx");
    expect(file).toContain("import {Outlet} from 'react-router';");
    expect(file).toContain("import './Layout.css';");
    expect(file).toMatch(
      /<main composition=\{\{slot: [^\n]*className="main" aria-label="Content">\n\s*<Outlet \/>\n\s*<\/main>/,
    );
    const css = code("src/components/Layout.css");
    expect(css).toMatch(
      /\.body \{[^}]*display: flex;[^}]*flex-direction: column;/,
    );
    expect(css).toMatch(
      /\.main \{[^}]*flex-grow: 1;[^}]*flex-shrink: 1;[^}]*flex-basis: 0%;/,
    );
  });

  it("round-trips: unchanged code plans nothing, an added element is the layout's", async () => {
    const { h, code } = await open();
    const path = "src/components/Layout.tsx";
    const before = code(path);
    const draft = (edited: string) => {
      const session = catalogCodeViewProjectSession(h.graph());
      const baseline = catalogCodeViewFileBaseline(session, h.graph(), path)!;
      let at = 0;
      while (at < baseline.code.length && baseline.code[at] === edited[at])
        at += 1;
      const changes =
        edited === baseline.code
          ? []
          : [
              {
                fromA: at,
                toA: baseline.code.length,
                insert: edited.slice(at),
              },
            ];
      return { session, drafts: [{ path, edited, changes }] };
    };
    const same = draft(before);
    const plan = catalogCodeViewProjectPlan({
      reader: h.graph().commandReader,
      ...same,
      newId: h.workspace.newId,
      strict: true,
    });
    expect(plan.rejected).toEqual([]);
    if (plan.command) h.run(plan.command);
    expect(code(path)).toBe(before);
    const added = draft(
      before.replace("<>\n", "<>\n      <Text>Header</Text>\n"),
    );
    expect(
      catalogCodeViewProjectApply(h.workspace, added.session, added.drafts),
    ).toMatchObject({ rejected: [], applied: true });
    expect(code(path)).toContain("Header");
    expect(code(path)).toContain("<Outlet />");
    expect(code("src/pages/Home.tsx")).not.toContain("Header");
  });

  it("refuses a dropped or moved <Outlet />", async () => {
    const { h, code } = await open();
    const path = "src/components/Layout.tsx";
    const before = code(path);
    const line = /\n\s*<Outlet \/>/;
    for (const edited of [
      before.replace(line, ""),
      before.replace(line, "").replace("<>\n", "<>\n      <Outlet />\n"),
    ]) {
      const session = catalogCodeViewProjectSession(h.graph());
      const base = catalogCodeViewFileBaseline(session, h.graph(), path)!.code;
      const result = catalogCodeViewProjectApply(h.workspace, session, [
        {
          path,
          edited,
          changes: [{ fromA: 0, toA: base.length, insert: edited }],
        },
      ]);
      expect(result.applied).toBe(false);
      expect(result.rejected.map((item) => item.detail)).toContain("Outlet");
    }
    expect(code(path)).toBe(before);
  });
});
