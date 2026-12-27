#!/usr/bin/env node
/**
 * 세계 나라 경계 데이터 — `world-atlas` 의 `countries-110m.json` (Natural Earth 1:110m, TopoJSON) 을 값 손실 없이 짧은 글자로 옮긴다.
 *
 * Usage: node packages/rendering/scripts/generate-world.mjs [--check]
 *
 * 원본 JSON 은 gzip 38 kB 이고 대부분이 숫자 사이의 괄호 · 쉼표다. 호의 정수 차분을 가변 길이 46진 글자로 적어 28.6 kB 로 줄인다
 * (지도를 그리는 Publish 문서가 받는 양 — ADR-353 한도, ADR-352 Phase 6). 푸는 쪽은 `src/chart/families/geo/world.ts`.
 *
 * - 호: 정수 n 을 zigzag (0, −1, 1, −2 …) 로 바꿔 낮은 자리부터 적는다. 글자 = 35 + 값, 뒤에 자리가 더 있으면 + 46. 호 사이는 빈칸.
 * - 나라: `id:다각형+다각형` 을 `;` 로 잇는다. 다각형 = 고리를 `/` 로 (첫 고리 = 바깥, 나머지 = 구멍), 고리 = 호 번호를 `,` 로.
 * - 이름은 따로 낸다 — 이름을 읽지 않는 지도 (Map) 가 받지 않는다.
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = require.resolve("world-atlas/countries-110m.json");
const { version } = require("world-atlas/package.json");
const topology = JSON.parse(await readFile(source, "utf8"));

const BASE = 46;
const FIRST = 35;
function encodeNumber(n) {
  let rest = n < 0 ? -2 * n - 1 : 2 * n;
  let text = "";
  while (rest >= BASE) {
    text += String.fromCharCode(FIRST + BASE + (rest % BASE));
    rest = Math.floor(rest / BASE);
  }
  return text + String.fromCharCode(FIRST + rest);
}

const arcs = topology.arcs
  .map((arc) => arc.flat().map(encodeNumber).join(""))
  .join(" ");
const countries = topology.objects.countries.geometries;
const shapes = countries
  .map(({ id, type, arcs: own }) => {
    const polygons = type === "Polygon" ? [own] : own;
    return `${id ?? ""}:${polygons
      .map((rings) => rings.map((ring) => ring.join(",")).join("/"))
      .join("+")}`;
  })
  .join(";");

const head = (what) => `/**
 * ${what} (자동 생성).
 *
 * 생성 스크립트: packages/rendering/scripts/generate-world.mjs
 * 출처: world-atlas ${version} \`countries-110m.json\` — Natural Earth 1:110m (public domain), 묶음 ISC © Michael Bostock.
 *
 * @generated
 */

`;
const files = {
  "worldData.generated.ts": `${head("세계 나라 경계 — 호 · 나라")}export const WORLD_TRANSFORM = [
  ${[topology.transform.scale, topology.transform.translate].flat().join(", ")},
] as const;

export const WORLD_ARCS =
  ${JSON.stringify(arcs)};

export const WORLD_SHAPES =
  ${JSON.stringify(shapes)};
`,
  "worldNames.generated.ts": `${head("세계 나라 이름 — `worldCountries()` 와 같은 순서")}export const WORLD_NAMES =
  ${JSON.stringify(countries.map((c) => c.properties.name).join("|"))};
`,
};

const check = process.argv.includes("--check");
for (const [name, text] of Object.entries(files)) {
  const path = fileURLToPath(
    new URL(`../src/chart/families/geo/${name}`, import.meta.url),
  );
  if (!check) await writeFile(path, text);
  else if ((await readFile(path, "utf8")) !== text) {
    console.error(`${name} 이 원본과 다르다 — pnpm generate:world`);
    process.exitCode = 1;
  }
}
