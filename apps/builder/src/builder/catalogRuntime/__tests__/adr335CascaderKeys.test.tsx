import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "react-aria-components/Button";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { Input } from "react-aria-components/Input";
import { SearchField } from "react-aria-components/SearchField";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CatalogPopover } from "../../../../../../packages/shared/src/catalog/runtime/CatalogPopover";
import { cascaderTable } from "../../../../../../packages/shared/src/catalog/runtime/cascader";
import { CatalogCascader } from "../../../../../../packages/shared/src/catalog/runtime/cascader.components";
import {
  CascaderList,
  CascaderValue,
  type CascaderMode,
} from "../../../../../../packages/shared/src/components/Cascader";

/**
 * ADR-335 Phase 2 (user answer 7(c), 2026-12-07 — the completeness table's two key gaps, measured
 * live on HEAD `e185ca8ab`): a `drill` · `tree` field's closed Button opens on ↓ as a Select's does
 * (react-aria `useMenuTrigger`'s keys, the dialog's names), and a `drill` field's search narrows its
 * level to a RAC `Menu` on the search's `Autocomplete` — ↓ from the search field reaches the
 * matching rows (Enter acts on them — a browser check). With no label and no placeholder
 * the Button's name is 「Choose an option」 in the site's language.
 */
afterEach(() => {
  vi.restoreAllMocks();
});
beforeAll(async () => {
  await import("../../../../../../packages/shared/src/catalog/runtime/cascaderMenu.components");
});

const settle = () => act(async () => new Promise((r) => setTimeout(r, 600)));

const ITEMS: Parameters<typeof cascaderTable>[0] = [
  {
    key: "1",
    name: "Electronics",
    children: [{ key: "11", name: "Laptops" }],
  },
  { key: "3", name: "Books" },
  { key: "4", name: "Boots" },
];

function field(mode: CascaderMode, onChange = vi.fn()) {
  const view = render(
    createElement(
      CatalogCascader,
      {
        label: "Category",
        placeholder: "Choose",
        table: cascaderTable(ITEMS),
        mode,
        value: null,
        onChange,
      },
      createElement(
        Button,
        {},
        createElement(CascaderValue, { text: "Choose", placeholder: true }),
      ),
      createElement(CatalogPopover, {
        children: createElement(
          Fragment,
          null,
          createElement(SearchField, {}, createElement(Input)),
          createElement(CascaderList, {
            "data-size": "M",
            renderRow: () => createElement(Fragment),
          }),
        ),
      }),
    ),
  );
  return Object.assign(view, { onChange });
}

describe("ADR-335 — Cascader keys (user answer 7(c))", () => {
  for (const mode of ["drill", "tree", "columns"] as const)
    it(`${mode}: ↓ on the closed Button opens the field`, async () => {
      const view = field(mode);
      const user = userEvent.setup();
      view.container.querySelector("button")!.focus();
      await user.keyboard("{ArrowDown}");
      await settle();
      expect(
        view.container
          .querySelector(".react-aria-Cascader")!
          .getAttribute("data-open"),
      ).toBe("true");
      view.unmount();
    });

  // (Enter on the focused row — RAC `Autocomplete` sends it as a click — is checked in a browser:
  //  jsdom's click does not reach the row, the `deep` results' Menu neither — breakdown §기록.)
  it("drill: ↓ from the search field reaches the level's matching rows", async () => {
    const view = field("drill");
    const user = userEvent.setup();
    view.container.querySelector("button")!.focus();
    await user.keyboard("{Enter}");
    await settle();
    await user.keyboard("Boo");
    await settle();
    const search = document.activeElement as HTMLInputElement;
    expect(search.tagName).toBe("INPUT");
    // (The level's matching rows — a menu on the search, not the level's grid.)
    expect(
      [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map(
        (row) => row.textContent,
      ),
    ).toEqual(["Books", "Boots"]);
    await user.keyboard("{ArrowDown}");
    const active = search.getAttribute("aria-activedescendant");
    expect(document.getElementById(active ?? "")?.textContent).toBe("Books");
    view.unmount();
  });

  it("with no label and no placeholder the Button's name is 「Choose an option」 in the site's language", () => {
    const markup = (locale: string) =>
      renderToStaticMarkup(
        createElement(I18nProvider, {
          locale,
          children: createElement(
            CatalogCascader,
            { table: cascaderTable(ITEMS), mode: "drill" },
            createElement(Button, {}),
          ),
        }),
      );
    expect(markup("en-US")).toContain('aria-label="Choose an option"');
    expect(markup("ko-KR")).toContain('aria-label="옵션 선택"');
  });
});
