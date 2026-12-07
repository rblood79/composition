#!/usr/bin/env node
// adr335-inventory.mjs — ADR-335 breakdown §2 실측 표를 작업 트리에서 다시 잰다 (Phase 0 · 묶음
// 시작마다 그 행 — R5).
//
// 세는 법 (2026-12-04 표와 같다 — 방법이 바뀌면 값 차이가 방법 차이로 보인다):
//   - 구현 파일을 이어 붙여 센다 (`packages/shared/src/` 기준 경로, 시험 파일 제외).
//   - 줄: 파일의 줄 수 (`wc -l`).
//   - 내보내는 Context: `export const <X>Context` · 내부: `export` 없는 `const <X>Context = createContext`.
//   - `useContextProps` · `useRenderProps`: 호출 수 (import 줄 제외).
//   - 직접 적은 role · aria: `role=` · `role:` · `aria-<이름>` 문자열 수 (근삿값 — hook 이 돌려주는
//     props 는 세지 않는다, 주석 안 문자열도 센다 — 12-04 표와 같게).
//   - catalog 타입 참조: catalog runtime 의 record · root 타입 이름이 나온 수
//     (`CatalogConsumerNode` · `CatalogCompositionRoot` · `DelegatedDomInput` · `CatalogRuntime` ·
//     `CatalogGraph` · `NodeEntry` · `CatalogLibrary` · `CatalogDomInput`).
//   - `DELEGATED` render 줄: `delegatedDom.runtime.ts` 의 `DELEGATED` 표에서 그 type 항목의 줄 수
//     (`  <type>: {` 부터 다음 항목 앞까지). 표에 없으면 `—`.
//   - 동적 import: 구현 파일 안의 `import("…")` 와 두 runtime 표 (`delegatedDom.runtime.ts` ·
//     `domBinding.runtime.ts`) 가 가족 파일을 `import("./<파일>")` 하는 수. 무엇이 lazy 인지는
//     breakdown §2 의 글로 적는다 (이 스크립트는 수만 낸다).
//
// 사용: node apps/builder/scripts/adr335-inventory.mjs [--json <path>]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SRC = resolve(ROOT, "packages/shared/src");
const R = "catalog/runtime/";
const C = "components/";

/** 가족 → { types (DELEGATED 키 · 소문자), files }. 12-04 표의 파일 목록 (지운 파일은 뺐다). */
const FAMILIES = {
  Timeline: {
    types: ["timeline", "timelineitem"],
    files: [`${C}Timeline.tsx`, `${R}timeline.components.tsx`],
  },
  Pagination: {
    types: ["pagination"],
    // (ADR-335 Phase 1 — the click capture `paginationClick` is gone; the component is its file.)
    files: [`${C}Pagination.tsx`],
  },
  Rating: { types: ["rating"], files: [`${R}rating.components.tsx`] },
  StepList: {
    types: ["stepper", "steplist", "step", "steppanel"],
    files: [`${C}StepList.tsx`],
  },
  Nav: { types: ["nav"], files: [`${R}navRoute.components.tsx`] },
  Resizable: {
    types: ["resizablepanelgroup", "resizablepanel", "resizablehandle"],
    files: [`${C}Resizable.tsx`, `${C}useResizableHandle.tsx`],
  },
  "정적 leaf": {
    types: ["icon", "illustration", "metervalue", "progressbarvalue"],
    files: [`${C}Icon.tsx`],
  },
  Cascader: {
    types: ["cascader", "cascaderlist", "cascaderitem"],
    // (ADR-335 Phase 2 — the form-value input moved into `components/Cascader.tsx` `useCascader`.)
    files: [
      `${C}Cascader.tsx`,
      `${R}cascader.components.tsx`,
      `${R}cascaderMenu.components.tsx`,
      `${R}cascaderPanel.components.tsx`,
      `${R}cascaderSearch.components.tsx`,
    ],
  },
  FilterBar: {
    types: ["filterbar", "filterchip"],
    // (ADR-335 Phase 2 — the component and its hooks are `components/FilterBar.tsx`.)
    files: [
      `${C}FilterBar.tsx`,
      `${R}filterBar.components.tsx`,
      `${R}filterBuilder.components.tsx`,
      `${R}filterBarRun.tsx`,
    ],
  },
  EventCalendar: {
    types: ["eventcalendar", "eventcalendarview", "eventcalendarevent"],
    files: [
      `${C}EventCalendar.tsx`,
      `${R}eventCalendar.components.tsx`,
      `${R}eventCalendarTimeGrid.components.tsx`,
      `${R}eventCalendarDrag.components.tsx`,
    ],
  },
  FileUpload: {
    types: ["fileupload"],
    files: [`${C}FileUpload.tsx`, `${C}FileUploadActive.components.tsx`],
  },
  Toast: {
    types: ["toast"],
    files: [`${C}Toast.tsx`, `${C}ToastRegion.lazy.tsx`],
  },
  Field: { types: ["field"], files: [`${C}Field.tsx`] },
  Gantt: {
    types: ["gantt"],
    files: [
      `${R}ganttNavigation.components.tsx`,
      `${R}ganttTreeRow.components.tsx`,
      `${R}ganttSlot.components.tsx`,
      `${R}ganttRowDragAndDrop.components.tsx`,
      `${R}tableTimelineColumn.components.tsx`,
      `${R}useGanttScene.ts`,
      // (Phase 3 re-measure — the add-task · editor origins and the dialog choices are Gantt's too.)
      `${R}ganttAddTaskOrigin.components.tsx`,
      `${R}ganttTaskEditorOrigin.components.tsx`,
      `${R}ganttDialogChoices.tsx`,
    ],
  },
  Chart: {
    types: ["chart"],
    files: [
      `${C}Chart.tsx`,
      `${C}chart/RechartsChart.tsx`,
      `${C}chart/FamilySceneHost.tsx`,
      `${C}chart/chartInteraction.tsx`,
      `${C}chart/chartTargets.tsx`,
      `${C}chart/legendToggles.tsx`,
      `${C}chart/svgDecorations.tsx`,
    ],
  },
};

const read = (path) => readFileSync(resolve(SRC, path), "utf8");
const count = (text, re) => (text.match(re) ?? []).length;

/** `DELEGATED` 표의 항목별 줄 수 (`  <type>: {` 부터 다음 두 칸 들여쓴 항목 앞까지). */
function delegatedLines() {
  const lines = read(`${R}delegatedDom.runtime.ts`).split("\n");
  const start = lines.findIndex((line) =>
    /^const DELEGATED: Record<string, DelegatedDomBinding> = \{/.test(line),
  );
  if (start < 0) throw new Error("DELEGATED 표를 찾지 못했다");
  const out = new Map();
  let current;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === "};") break;
    const head = /^ {2}([a-z]+): \{/.exec(line);
    if (head) {
      current = head[1];
      out.set(current, 0);
    }
    if (current) out.set(current, out.get(current) + 1);
  }
  return out;
}

/**
 * 이름 있는 블록 — top-level 선언 (`const` · `function`) 또는 클래스 메서드 (`  <name>(`) — 그 줄의
 * 들여쓰기로 닫는 줄 (`}` · `};`) 까지.
 */
function block(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) =>
    new RegExp(
      `^(?:(?:export )?(?:const|function|async function) ${name}\\b| {2}${name}\\()`,
    ).test(line),
  );
  if (start < 0) throw new Error(`${name} 블록을 찾지 못했다`);
  const indent = /^ */.exec(lines[start])[0];
  let end = start + 1;
  while (end < lines.length && !new RegExp(`^${indent}\\};?$`).test(lines[end]))
    end++;
  return lines.slice(start, end + 1).join("\n");
}

const TYPE_REF =
  /\b(CatalogConsumerNode|CatalogCompositionRoot|DelegatedDomInput|CatalogRuntime|CatalogGraph|NodeEntry|CatalogLibrary|CatalogDomInput)\b/g;

const delegated = delegatedLines();
/** The two runtime tables — a family's chunk is a dynamic `import("./<file>")` there. */
const runtimeTables = [
  read(`${R}delegatedDom.runtime.ts`),
  read(`${R}domBinding.runtime.ts`),
].join("\n");
const rows = [];
for (const [family, spec] of Object.entries(FAMILIES)) {
  const files = spec.files.filter((file) => {
    if (!existsSync(resolve(SRC, file))) {
      console.error(`없는 파일: ${file}`);
      process.exit(2);
    }
    return true;
  });
  const parts = files.map(read);
  for (const [file, name] of spec.extra ?? [])
    parts.push(block(read(file), name));
  const text = parts.join("\n");
  const lineCount = parts.reduce(
    (sum, part) =>
      sum + part.split("\n").length - (part.endsWith("\n") ? 1 : 0),
    0,
  );
  const delegatedEntries = spec.types
    .filter((type) => delegated.has(type))
    .map((type) => [type, delegated.get(type)]);
  // (Dynamic imports of the family's runtime files from the two runtime tables.)
  const lazyOutside = files.reduce(
    (sum, file) =>
      sum +
      runtimeTables.split(
        `import("./${file.replace(R, "").replace(/\.tsx?$/, "")}")`,
      ).length -
      1,
    0,
  );
  rows.push({
    family,
    types: spec.types,
    files: [...files, ...(spec.extra ?? []).map(([f, n]) => `${f}#${n}`)],
    lines: lineCount,
    exportedContexts: count(text, /export const \w+Context\b/g),
    internalContexts: count(
      text,
      /^(?!export )const \w+Context = (React\.)?createContext/gm,
    ),
    useContextProps: count(text, /\buseContextProps\(/g),
    useRenderProps: count(text, /\buseRenderProps\(/g),
    roleAria: count(text, /role=|role:|aria-[a-z]+/g),
    catalogTypeRefs: count(text, TYPE_REF),
    delegated: delegatedEntries,
    lazy: count(text, /\bimport\(\s*"/g) + lazyOutside,
  });
}

const jsonAt = process.argv.indexOf("--json");
if (jsonAt > 0) {
  const path = process.argv[jsonAt + 1];
  if (!path) {
    console.error("--json 뒤에 경로가 없다");
    process.exit(2);
  }
  writeFileSync(path, `${JSON.stringify(rows, null, 1)}\n`);
}

console.log(
  "| 가족 | 줄 | 내보내는 Context (내부) | `useContextProps` · `useRenderProps` | 직접 적은 role · aria | catalog 타입 참조 | `DELEGATED` render 줄 | 동적 `import(` |",
);
console.log("| --- | ---: | :---: | :---: | ---: | ---: | --- | ---: |");
for (const row of rows)
  console.log(
    `| ${row.family} | ${row.lines.toLocaleString("en-US")} | ${row.exportedContexts}${row.internalContexts ? ` (${row.internalContexts})` : ""} | ${row.useContextProps} · ${row.useRenderProps} | ${row.roleAria} | ${row.catalogTypeRefs} | ${row.delegated.length ? row.delegated.map(([, n]) => n).join(" + ") : "—"} | ${row.lazy} |`,
  );
