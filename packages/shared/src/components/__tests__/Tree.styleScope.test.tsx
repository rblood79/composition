import { readFile } from "node:fs/promises";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Tree as AriaTree } from "react-aria-components/Tree";
import { describe, expect, it } from "vitest";

import { Tree, TreeItem } from "../Tree";

const TREE_STYLE_MARKER = 'data-composition-tree="true"';

function renderPublicTree(): string {
  return renderToStaticMarkup(
    <Tree aria-label="Files" className="consumer-tree">
      <TreeItem id="file-1" title="File 1" showInfoButton={false} />
    </Tree>,
  );
}

function selectorPreludesContaining(css: string, needle: string): string[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors: string[] = [];
  let index = source.indexOf(needle);

  while (index >= 0) {
    const selectorEnd = source.indexOf("{", index);
    const selectorStart =
      Math.max(source.lastIndexOf("{", index), source.lastIndexOf("}", index)) +
      1;

    if (selectorEnd >= 0) {
      selectors.push(source.slice(selectorStart, selectorEnd).trim());
    }
    index = source.indexOf(needle, index + needle.length);
  }

  return selectors;
}

describe("Tree public style scope", () => {
  it("public Tree root만 style marker를 발행하고 consumer class를 보존한다", () => {
    const html = renderPublicTree();

    expect(html).toContain(TREE_STYLE_MARKER);
    expect(html).toMatch(/class="[^"]*react-aria-Tree[^"]*consumer-tree/);
  });

  it("raw React Aria Tree는 public Tree style scope에 자동 편입되지 않는다", () => {
    const html = renderToStaticMarkup(
      <AriaTree aria-label="Authoring tree">{[]}</AriaTree>,
    );

    expect(html).not.toContain("data-composition-tree");
  });

  it("Tree rule 의 생성 시트 (generated/Tree.css) 의 모든 Tree/TreeItem selector가 Tree 루트 아래에 있다", async () => {
    // (ADR-345 2026-12-19: 수동 Tree.css 는 Tree rule 의 `partStateStyles` 로 옮겨 지워졌다 — public marker 의 격리는
    //  Builder 가 사용자 컴포넌트 시트를 싣지 않는 것 (ADR-305) 이 맡는다.)
    const css = await readFile(
      new URL("../styles/generated/Tree.css", import.meta.url),
      "utf-8",
    );
    const selectors = selectorPreludesContaining(css, ".react-aria-Tree");

    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      expect(selector, selector).toMatch(
        /^\.react-aria-Tree\.react-aria-Tree\b/,
      );
    }
    expect(css).toContain(
      ".react-aria-Tree.react-aria-Tree .react-aria-TreeItem",
    );
  });
});
