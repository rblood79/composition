import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "react-aria-components/Button";
import { Label } from "react-aria-components/Label";

import {
  Button as PartButton,
  Cascader,
  CascaderContext,
  CascaderValue,
  Description,
  FieldError,
  Icon,
  Label as PartLabel,
  Popover,
  SelectValue,
} from "../Cascader";
import { cascaderTable } from "../../catalog/runtime/cascader";
import { CASCADER_TEMPLATES } from "../../catalog/document/cascaderOrigins";
import { REUSABLE_ORIGIN_TEMPLATES } from "../../catalog/document/generated/reusableOriginLibrary";

/**
 * ADR-335 Phase 2 — the public Cascader (Code view's `@composition/components/Cascader`) without the
 * catalog runtime: its parts' contexts (the Label's id · the Button's name: value text, then label),
 * render props · Context props, the value text of a start key; and the placeholder in the site's
 * language (user answer 7(c) — the reference Select's origin too).
 */
const TABLE = cascaderTable([
  { key: "1", name: "Electronics", children: [{ key: "11", name: "Laptops" }] },
  { key: "3", name: "Books" },
]);

describe("ADR-335 — Cascader without the catalog runtime", () => {
  it("its parts take the field's contexts; the value text reads the start key's path", () => {
    const html = renderToStaticMarkup(
      <Cascader label="Category" table={TABLE} defaultValue="11">
        <Label>Category</Label>
        <Button>
          <CascaderValue text="" placeholder />
        </Button>
      </Cascader>,
    );
    expect(html).toMatch(/^<div class="react-aria-Cascader">/);
    expect(html).toContain(">Electronics / Laptops</span>");
    const labelId = html.match(
      /<span[^>]*class="react-aria-Label"[^>]*id="([^"]+)"/,
    )?.[1];
    const valueId = html.match(
      /<span id="([^"]+)" class="react-aria-SelectValue"/,
    )?.[1];
    expect(html).toContain(`aria-labelledby="${valueId} ${labelId}"`);
  });

  it("the Code view's parts from this file compose: the value part is this field's (no Select state)", () => {
    const html = renderToStaticMarkup(
      <Cascader label="Category" placeholder="Choose" table={TABLE}>
        <PartLabel>Category</PartLabel>
        <PartButton>
          <SelectValue />
          <Icon iconName="chevron-down" />
        </PartButton>
        <Description />
        <FieldError />
        <Popover>
          <div />
        </Popover>
      </Cascader>,
    );
    expect(html).toMatch(/class="react-aria-SelectValue"[^>]*>Choose<\/span>/);
  });

  it("render props · Context props; a required named field carries its form value", () => {
    const html = renderToStaticMarkup(
      <CascaderContext.Provider value={{ id: "category" }}>
        <Cascader
          table={TABLE}
          isRequired
          name="category"
          defaultValue="3"
          className={({ isRequired, isOpen }) =>
            `field-${isRequired}-${isOpen}`
          }
        />
      </CascaderContext.Provider>,
    );
    expect(html).toContain('class="field-true-false"');
    expect(html).toContain('id="category"');
    expect(html).toContain('name="category" value="3"');
  });

  it("the placeholder in Korean: the Cascader's and the Select's origins", () => {
    const root = (id: string) =>
      [...CASCADER_TEMPLATES, ...REUSABLE_ORIGIN_TEMPLATES].find(
        (template) => template.id === id,
      ) as { localizedProps?: Record<string, Record<string, string>> };
    for (const id of [
      "lib:template:component-cascader",
      "lib:template:component-select",
    ])
      expect(root(id).localizedProps?.placeholder?.ko, id).toBe("옵션 선택...");
  });
});
