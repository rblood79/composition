import { describe, expect, it } from "vitest";
import { getIconData } from "@composition/rendering";
import {
  buildV2Generation,
  encodeManifest,
  readV2Generation,
} from "../../../assets/formatV2";
import { buildCatalogProjectJson, readCatalogProjectJson } from "../exchange";
import { catalogProjectIcons, readCatalogProjectIcons } from "../projectIcons";

describe("프로젝트 파일이 싣는 아이콘", () => {
  it("내용 어디에 적혔든 아이콘 이름이면 그 path 데이터를 싣는다 (alias 는 적힌 이름 그대로)", () => {
    const icons = catalogProjectIcons({
      project: { id: "p", name: "P" },
      document: {
        entries: {
          a: { props: { iconName: "rocket" } },
          b: { overrides: [{ key: "icon", value: "sparkles" }] },
          // (데이터 행 · 변수 값도 문서 안에 있다 — 아이콘 이름을 데이터로 넣은 경우)
          rows: [{ glyph: "home" }, { glyph: "not-an-icon" }],
        },
      },
    });
    expect(Object.keys(icons!.lucide).sort()).toEqual([
      "home",
      "rocket",
      "sparkles",
    ]);
    expect(icons!.version).toBe(1);
    expect(icons!.lucide.rocket).toEqual(getIconData("rocket"));
    // `home` 은 `house` 의 alias — Publish 는 alias 표 없이 적힌 이름으로 찾는다.
    expect(icons!.lucide.home).toEqual(getIconData("house"));
  });

  it("아이콘 이름이 아닌 값 · S2 글리프 · 객체 key 는 싣지 않는다", () => {
    expect(
      catalogProjectIcons({
        project: { id: "p", name: "P" },
        document: {
          rocket: 1,
          a: "{icon}",
          b: "",
          c: "s2-search",
          d: "Rocket",
          e: "constructor",
          f: 12,
          g: null,
        },
      }),
    ).toBeUndefined();
  });

  it("읽기 — 형식이 맞으면 표를, 없으면 빈 표를 돌려준다", () => {
    const lucide = {
      rocket: { paths: ["M1 1"], circles: [{ cx: 1, cy: 2, r: 3 }] },
    };
    expect(readCatalogProjectIcons({ version: 1, lucide })).toEqual(lucide);
    expect(readCatalogProjectIcons(undefined)).toEqual({});
  });

  it("읽기 — 형식이 다르면 파일을 거절한다", () => {
    const bad: unknown[] = [
      null,
      "icons",
      { version: 2, lucide: {} },
      { version: 1 },
      { version: 1, lucide: [] },
      { version: 1, lucide: { rocket: { paths: "M1 1" } } },
      { version: 1, lucide: { rocket: { paths: [1] } } },
      { version: 1, lucide: { rocket: { paths: ["M1 1"], circles: [{}] } } },
      { version: 1, lucide: { "Not A Name": { paths: ["M1 1"] } } },
    ];
    for (const value of bad)
      expect(
        () => readCatalogProjectIcons(value),
        JSON.stringify(value),
      ).toThrow("INVALID_PROJECT_DATA:icons");
  });

  it("JSON 파일과 v2 묶음이 아이콘을 그대로 나른다", async () => {
    const content = {
      project: { id: "p", name: "P" },
      document: { entries: {} },
      icons: { version: 1, lucide: { rocket: getIconData("rocket")! } },
    };
    const json = await readCatalogProjectJson(
      await buildCatalogProjectJson(content, async () => null),
    );
    expect(json.content.icons).toEqual(content.icons);

    const generation = await buildV2Generation(content, async () => null, {
      revision: 1,
      previousRevision: null,
    });
    generation.files.set("manifest.json", encodeManifest(generation.manifest));
    const read = await readV2Generation({
      read: async (path) => generation.files.get(path) ?? null,
    });
    expect(read.content.icons).toEqual(content.icons);
    // 싣지 않은 파일은 part 도 없다.
    const { icons: _icons, ...plain } = content;
    const without = await buildV2Generation(plain, async () => null, {
      revision: 1,
      previousRevision: null,
    });
    expect(without.manifest.parts.icons).toBeUndefined();
  });
});
