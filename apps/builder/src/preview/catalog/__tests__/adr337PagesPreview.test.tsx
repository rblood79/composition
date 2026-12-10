import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type {
  CollectionEntry,
  EntryId,
  NodeId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createPage,
  setDataEntries,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  PAGES_CELLS_REFUSED,
  PAGES_ROWS_REFUSED,
  PAGES_SYSTEM_COLLECTION_ID,
} from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-337 G2 (Preview session) — a list bound to Pages shows the pages in the Preview, follows a
 * page command delivered as a document delta (no data message), and a rule's row edit of Pages
 * (append · insert · move · remove) is reported, never applied (rule 1).
 */
describe("ADR-337 Pages in the Preview session", () => {
  it("Pages 에 연결한 ListBox = 페이지 목록 · 페이지 이름 편집이 delta 로 따라옴 · 행 편집은 거절 보고", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = await openAdr280Preview(["ListBox"]);
    const [list] = h.ids as [NodeId];
    const graph = h.workspace.runtime.graph;
    const about = "project:page:about" as EntryId<"page">;
    h.workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: about,
          route: "/about",
          name: "About",
          children: [],
        },
      }),
    );
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: list }],
        {
          collectionId: PAGES_SYSTEM_COLLECTION_ID,
          fieldMap: {
            label: "data:field:f-pages-name",
            value: "data:field:f-pages-id",
          },
        } as never,
        h.workspace.newId,
      ),
    );
    h.flush();
    const options = () =>
      [...h.view.container.querySelectorAll('[role="option"]')].map((el) =>
        el.textContent?.trim(),
      );
    const home = (graph.getEntry(graph.projectId) as ProjectEntry).pageIds[0]!;
    const homeName = (graph.getEntry(home) as { name: string }).name;
    expect(options()).toEqual([homeName, "About"]);

    h.workspace.execute(updatePage({ id: about, fields: { name: "Company" } }));
    h.flush();
    expect(options()).toEqual([homeName, "Company"]);

    let results: { ok: boolean; reason?: string }[] = [];
    act(() => {
      results = [
        h.session.append("pages", { name: "x" }),
        h.session.insert("pages", { index: 0 }, { name: "x" }),
        h.session.move("pages", [about], { index: 0 }),
        h.session.remove("pages", [about]),
      ];
    });
    expect(results).toEqual(
      Array(4).fill({ ok: false, reason: PAGES_ROWS_REFUSED }),
    );
    h.flush();
    expect(options()).toEqual([homeName, "Company"]);

    // Rule 3 — a system column is the page's (the list would point at a route no page has).
    const refused = { ok: false, reason: PAGES_CELLS_REFUSED };
    act(() => {
      expect(
        h.session.update("pages", about, { name: "x", route: "/x" }),
      ).toEqual(refused);
      expect(
        h.session.updateMany("pages", [{ key: about, fields: { name: "x" } }]),
      ).toEqual({ ok: true, written: [], skipped: { system: 1 } });
    });
    h.flush();
    expect(options()).toEqual([homeName, "Company"]);

    // A user's own column of the Pages is edited as any collection's.
    const pages = h.workspace.runtime.graph.getEntry(
      PAGES_SYSTEM_COLLECTION_ID,
    ) as CollectionEntry;
    h.workspace.execute(
      setDataEntries({
        puts: [
          {
            ...pages,
            schema: [
              ...pages.schema,
              { id: "f-menu", key: "menu", type: "string" },
            ],
          },
        ],
      }),
    );
    h.flush();
    act(() => {
      expect(
        h.session.update("pages", about, { id: about, menu: "Us" }),
      ).toMatchObject({ ok: true });
    });
    expect(
      h.session.update("pages", about, { name: "x", menu: "We" }),
    ).toMatchObject({ ok: true, reason: PAGES_CELLS_REFUSED });
    h.flush();
    expect(options()).toEqual([homeName, "Company"]);
  });
});
