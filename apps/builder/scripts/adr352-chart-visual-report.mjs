#!/usr/bin/env node
// adr352-chart-visual-report.mjs — adr352-chart-visual-sweep.mjs 의 보조 모듈 (집계 · 훑어보기 페이지).
//
// 색인 (`index.json`) 을 코드의 분모와 대조한다. 분모는 색인이 아니라 Chart 저작 표에서 읽는다 —
// `packages/rendering/src/chart/authoring.ts` 의 `CHART_DESCRIPTORS` (삽입 경로) · `CHART_TYPE_DESCRIPTORS`
// (유형) · 유형별 `presets`. 색인만 보고 세면 찍지 못한 유형이 「없는 유형」 으로 사라진다.
//
//   node apps/builder/scripts/adr352-chart-visual-report.mjs --out <dir> [--index <file>] [--report-dir <dir>]
//
//   --out <dir>         sweep 이 쓴 폴더 (index.json · env.json · shots/)
//   --index <file>      다른 색인으로 집계 (대조군 — 기본 <out>/index.json). 파일 경로는 --out 기준으로 푼다
//   --report-dir <dir>  summary.md · index.html 을 쓸 곳 (기본 --out)
//   --source-rev <rev>  분모를 읽을 commit (기본: env.json 에 적힌 것 — sweep 과 같은 코드)
//
// 종료 코드: 계획한 범위에 누락 · 파일 없음 · 미검증이 있으면 1, 없으면 0.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const AUTHORING = "packages/rendering/src/chart/authoring.ts";
export const CONSUMERS = ["canvas", "preview"];
export const SIZES = ["auto", "640x360", "320x180"];
export const THEMES = ["light", "dark"];

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/**
 * Chart 저작 표 (`authoring.ts`) 를 Node 에서 읽는다 — esbuild 로 한 파일로 묶어 import 한다 (family chunk 포함).
 * `rev` 를 주면 그 commit 의 `packages/rendering/src` 를 임시 폴더에 풀어 읽는다: 찍는 빌드와 같은 코드의 분모를
 * 쓰기 위해서다 (작업 폴더는 그사이 바뀔 수 있다). `git archive` 는 저장소를 고치지 않는다.
 */
export async function loadChartAuthoring({
  repoRoot = REPO_ROOT,
  rev = null,
} = {}) {
  const requireFromBuilder = createRequire(
    path.join(repoRoot, "apps/builder/package.json"),
  );
  const esbuild = createRequire(requireFromBuilder.resolve("vite"))("esbuild");
  const work = mkdtempSync(path.join(tmpdir(), "adr352-authoring-"));
  try {
    let sourceRoot = repoRoot;
    if (rev) {
      const tar = execFileSync(
        "git",
        [
          "-C",
          repoRoot,
          "archive",
          "--format=tar",
          rev,
          "packages/rendering/src",
        ],
        { maxBuffer: 512 * 1024 * 1024 },
      );
      execFileSync("tar", ["-x", "-C", work], { input: tar });
      sourceRoot = work;
    }
    const entry = path.join(sourceRoot, AUTHORING);
    const result = await esbuild.build({
      entryPoints: [entry],
      absWorkingDir: sourceRoot,
      bundle: true,
      write: false,
      format: "esm",
      platform: "node",
      logLevel: "silent",
      // (임시 폴더에서 읽을 때 지도 자료 같은 패키지를 저장소의 것으로 푼다.)
      nodePaths: [path.join(repoRoot, "packages/rendering/node_modules")],
    });
    const file = path.join(work, "authoring.bundle.mjs");
    writeFileSync(file, result.outputFiles[0].text);
    const mod = await import(pathToFileURL(file).href);
    return {
      mod,
      source: {
        kind: rev ? "git" : "worktree",
        rev: rev ?? null,
        file: AUTHORING,
        sha256: sha256(readFileSync(entry)),
      },
    };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** 코드에서 읽은 분모 — 삽입 경로 · 유형 · (유형, 프리셋). Donut 은 삽입 경로일 뿐 유형 · 프리셋에 세지 않는다. */
export function chartDenominators(mod) {
  const paths = mod.CHART_DESCRIPTORS.map((d) => {
    const isTypeRow = d.paletteId === `chart-${d.chartType}`;
    return {
      paletteId: d.paletteId,
      chartType: d.chartType,
      family: d.family,
      label: d.label,
      isTypeRow,
      presets: isTypeRow
        ? d.presets.map((p) => ({ id: p.id, label: p.label }))
        : [],
    };
  });
  const types = paths.filter((p) => p.isTypeRow);
  if (types.length !== mod.CHART_TYPE_DESCRIPTORS.length)
    throw new Error(
      `유형 행 ${types.length} ≠ CHART_TYPE_DESCRIPTORS ${mod.CHART_TYPE_DESCRIPTORS.length}`,
    );
  return {
    insertPaths: paths.length,
    types: types.length,
    presets: types.reduce((n, p) => n + p.presets.length, 0),
    paths,
  };
}

export const cellKey = (c) =>
  [c.paletteId, c.state, c.preset ?? "", c.theme, c.size, c.consumer].join("|");
export const screenKey = (c) =>
  [c.paletteId, c.state, c.preset ?? "", c.theme, c.size].join("|");

/**
 * 비교 범위 — breakdown §5 G-Visual 「비교 범위와 절차」 1 과 이 하니스의 우선순위.
 * ①② 는 계획과 무관하게 늘 필수이고, ③ · ④ 는 실행 계획 (`plan.themes` · `plan.sizes` · `plan.presets`) 에 든 것만 필수다.
 */
export const GROUPS = [
  { id: "g1", label: "① 삽입 경로 × auto × light·dark" },
  { id: "g2", label: "② 프리셋 × auto × light" },
  { id: "g3", label: "③ 프리셋 × 640×360·320×180 × light·dark" },
  { id: "g4", label: "④ 프리셋 × auto × dark (우선순위 밖 — 전수 범위)" },
];

export function expectedCells(den) {
  const cells = [];
  for (const p of den.paths) {
    for (const theme of THEMES)
      for (const consumer of CONSUMERS)
        cells.push({
          group: "g1",
          paletteId: p.paletteId,
          chartType: p.chartType,
          state: "insert",
          preset: null,
          theme,
          size: "auto",
          consumer,
        });
    for (const preset of p.presets)
      for (const size of SIZES)
        for (const theme of THEMES)
          for (const consumer of CONSUMERS)
            cells.push({
              group: size === "auto" ? (theme === "light" ? "g2" : "g4") : "g3",
              paletteId: p.paletteId,
              chartType: p.chartType,
              state: "preset",
              preset: preset.id,
              theme,
              size,
              consumer,
            });
  }
  return cells;
}

function groupRequired(group, plan) {
  if (group === "g1" || group === "g2") return true;
  if (!plan || plan.presets === false) return false;
  const themes = plan.themes ?? THEMES;
  const sizes = plan.sizes ?? SIZES;
  if (group === "g4") return themes.includes("dark") && sizes.includes("auto");
  // g3 — 계획에 든 (크기, 테마) 가 하나라도 있으면 그 조합만 필수 (아래 cellRequired).
  return sizes.some((s) => s !== "auto");
}
function cellRequired(cell, plan) {
  if (!groupRequired(cell.group, plan)) return false;
  if (cell.group !== "g3") return true;
  return (
    (plan.themes ?? THEMES).includes(cell.theme) &&
    (plan.sizes ?? SIZES).includes(cell.size)
  );
}

/** 화면 한 장을 무효로 만드는 문제 (찍혔어도 근거로 쓸 수 없다) — 그 밖의 issue 는 제품 관찰이다. */
const UNVERIFIED_ISSUES = new Set([
  "not-ready",
  "unstable",
  "hidden",
  "occluded",
  "preview-sync-timeout",
  "network-busy",
]);

function classify(row, outDir) {
  if (!row) return { verdict: "missing", reasons: ["색인에 행 없음"] };
  const file = row.file ? path.join(outDir, row.file) : null;
  if (!file || !existsSync(file) || statSync(file).size === 0)
    return { verdict: "file-missing", reasons: [row.file ?? "(file 없음)"] };
  const issues = row.issues ?? [];
  const invalid = issues.filter((i) => UNVERIFIED_ISSUES.has(i));
  if (row.status !== "ok" || invalid.length)
    return {
      verdict: "unverified",
      reasons: invalid.length ? invalid : [row.status ?? "status 없음"],
    };
  if (issues.includes("blank")) return { verdict: "blank", reasons: ["blank"] };
  if ((row.errors ?? 0) > 0)
    return { verdict: "error", reasons: [`오류 ${row.errors}`] };
  return { verdict: "ok", reasons: [] };
}

const mode = (values) => {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/** 색인 · 분모 → 집계. `outDir` 는 행의 `file` 을 푸는 기준 폴더. */
export function buildReport({ index, den, outDir }) {
  const plan = index.plan ?? {};
  const rows = new Map();
  const duplicates = [];
  for (const row of index.rows ?? []) {
    const key = cellKey(row);
    if (rows.has(key)) duplicates.push(key);
    rows.set(key, row);
  }
  const cells = expectedCells(den).map((cell) => {
    const row = rows.get(cellKey(cell));
    return {
      ...cell,
      row,
      required: cellRequired(cell, plan),
      ...classify(row, outDir),
    };
  });
  const known = new Set(cells.map(cellKey));
  const extra = [...rows.keys()].filter((key) => !known.has(key));

  const groups = GROUPS.map((group) => {
    const own = cells.filter((c) => c.group === group.id);
    const by = (verdict) => own.filter((c) => c.verdict === verdict).length;
    return {
      ...group,
      required: groupRequired(group.id, plan),
      expected: own.length,
      requiredCells: own.filter((c) => c.required).length,
      ok: by("ok"),
      blank: by("blank"),
      error: by("error"),
      unverified: by("unverified"),
      fileMissing: by("file-missing"),
      missing: by("missing"),
    };
  });

  // 분모별 — 「찍힘」 = 그 단위의 필수 칸이 전부 파일로 있고 무효가 아니다 (빈 화면 · 오류는 찍힌 것으로 세고 따로 적는다).
  const captured = (c) =>
    c.verdict === "ok" || c.verdict === "blank" || c.verdict === "error";
  const unitDone = (list) => list.length > 0 && list.every(captured);
  const pathsDone = den.paths.filter((p) =>
    unitDone(
      cells.filter((c) => c.group === "g1" && c.paletteId === p.paletteId),
    ),
  );
  const typesDone = den.paths
    .filter((p) => p.isTypeRow)
    .filter((p) =>
      unitDone(
        cells.filter((c) => c.group === "g1" && c.paletteId === p.paletteId),
      ),
    );
  const presetUnits = den.paths.flatMap((p) =>
    p.presets.map((preset) => ({ path: p, preset })),
  );
  const presetCells = (unit, group) =>
    cells.filter(
      (c) =>
        c.group === group &&
        c.paletteId === unit.path.paletteId &&
        c.preset === unit.preset.id,
    );
  const presetsDone = (group) =>
    presetUnits.filter((unit) => {
      const own = presetCells(unit, group).filter((c) => c.required);
      return unitDone(own);
    });

  // 프리셋 재판별 — 화면마다 (두 소비자가 같은 값을 든다).
  const screens = new Map();
  for (const row of index.rows ?? []) {
    const key = screenKey(row);
    if (!screens.has(key)) screens.set(key, row);
  }
  const rejudge = presetUnits.map((unit) => {
    const own = [...screens.values()].filter(
      (r) =>
        r.state === "preset" &&
        r.paletteId === unit.path.paletteId &&
        r.preset === unit.preset.id,
    );
    const primary = own.find((r) => r.theme === "light" && r.size === "auto");
    const bad = own.filter(
      (r) =>
        r.judged?.source !== unit.preset.id ||
        (r.judged?.panel != null && r.judged.panel !== unit.preset.id),
    );
    return {
      paletteId: unit.path.paletteId,
      chartType: unit.path.chartType,
      preset: unit.preset.id,
      screens: own.length,
      source: primary?.judged?.source ?? null,
      panel: primary?.judged?.panel ?? null,
      applied: primary?.judged?.applied ?? null,
      ok:
        !!primary &&
        primary.judged?.source === unit.preset.id &&
        (primary.judged?.panel == null ||
          primary.judged.panel === unit.preset.id),
      badScreens: bad.map((r) => ({
        theme: r.theme,
        size: r.size,
        source: r.judged?.source ?? null,
        panel: r.judged?.panel ?? null,
      })),
    };
  });

  // 같은 프리셋을 다른 테마 pass 에서 다시 적용했을 때 props 가 같은가 (적용 순서 의존).
  const propsDrift = presetUnits.flatMap((unit) => {
    const own = [...screens.values()].filter(
      (r) =>
        r.state === "preset" &&
        r.paletteId === unit.path.paletteId &&
        r.preset === unit.preset.id &&
        r.propsHash,
    );
    const hashes = [...new Set(own.map((r) => r.propsHash))];
    return hashes.length > 1
      ? [
          {
            paletteId: unit.path.paletteId,
            preset: unit.preset.id,
            hashes: own.map((r) => `${r.theme}/${r.size}:${r.propsHash}`),
          },
        ]
      : [];
  });

  // 삽입 경로별 진입 애니메이션 초기 props.
  const animation = den.paths.map((p) => {
    const entry = (index.paths ?? []).find((x) => x.paletteId === p.paletteId);
    return {
      paletteId: p.paletteId,
      chartType: p.chartType,
      family: p.family,
      ...(entry?.insert?.animation ?? {}),
      insertJudged: entry?.insert?.judged ?? null,
      measured: !!entry?.insert?.animation,
    };
  });
  const animationKey = (a) =>
    [
      a.isAnimationActive,
      a.animationDuration,
      a.animationEasing,
      a.animationBegin,
    ].join(" · ");
  const measuredAnimation = animation.filter((a) => a.measured);
  const commonAnimation = mode(measuredAnimation.map(animationKey));

  const problems = cells.filter((c) => c.required && c.verdict !== "ok");
  const failing = problems.filter(
    (c) =>
      c.verdict === "missing" ||
      c.verdict === "file-missing" ||
      c.verdict === "unverified",
  );
  const heads = [
    ...new Set((index.runs ?? []).map((run) => run.servedHead ?? "(없음)")),
  ];
  return {
    plan,
    den,
    cells,
    groups,
    extra,
    duplicates,
    counts: {
      rows: (index.rows ?? []).length,
      files: cells.filter(captured).length,
      pathsDone: pathsDone.length,
      typesDone: typesDone.length,
      presetsG2: presetsDone("g2").length,
      presetsG3: presetsDone("g3").length,
      presetsG4: presetsDone("g4").length,
    },
    pathsMissing: den.paths
      .filter((p) => !pathsDone.includes(p))
      .map((p) => p.paletteId),
    presetsMissing: (group) => {
      const done = new Set(
        presetsDone(group).map((u) => `${u.path.paletteId}/${u.preset.id}`),
      );
      return presetUnits
        .map((u) => `${u.path.paletteId}/${u.preset.id}`)
        .filter((id) => !done.has(id));
    },
    rejudge,
    propsDrift,
    animation,
    commonAnimation,
    animationKey,
    problems,
    failing,
    heads,
    pathEntries: index.paths ?? [],
    failures: index.failures ?? [],
    crossCheck: index.crossCheck ?? [],
    screens: [...screens.values()],
  };
}

const esc = (text) =>
  String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const cellName = (c) =>
  `${c.paletteId} · ${c.state === "insert" ? "삽입" : c.preset} · ${c.theme} · ${c.size} · ${c.consumer}`;
const VERDICT_LABEL = {
  missing: "누락",
  "file-missing": "파일 없음",
  unverified: "미검증",
  blank: "빈 화면",
  error: "오류",
};

/** 긴 목록은 수와 앞 12개만. */
const some = (items) =>
  items.length === 0
    ? "—"
    : items.length <= 12
      ? items.join(", ")
      : `${items.length}개 — ${items.slice(0, 12).join(", ")} …`;

export function renderSummary({ report, index, env }) {
  const r = report;
  const lines = [];
  const add = (...text) => lines.push(...text);
  const table = (head, body) => {
    add(`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`);
    for (const row of body) add(`| ${row.join(" | ")} |`);
    add("");
  };
  add(
    `# ADR-352 Chart 제품 화면 훑기 — arm \`${index.arm}\``,
    "",
    `- 생성: ${new Date().toISOString()} · 색인 행 ${r.counts.rows} · 색인 스키마 \`${index.schema}\``,
    `- 서빙한 빌드 head: ${r.heads.map((h) => `\`${h}\``).join(", ") || "(기록 없음)"}${r.heads.length > 1 ? " — **여러 빌드가 섞였다 (한 arm 으로 쓸 수 없다)**" : ""}`,
    `- 분모 출처: \`${env?.descriptorSource?.file ?? AUTHORING}\` (${env?.descriptorSource?.kind ?? "?"}${env?.descriptorSource?.rev ? ` ${String(env.descriptorSource.rev).slice(0, 10)}` : ""}, sha256 ${String(env?.descriptorSource?.sha256 ?? "").slice(0, 12)})`,
    `- 실행 조건: Chromium ${env?.browser?.version ?? "?"} · viewport ${env?.viewport?.width}×${env?.viewport?.height} · DPR ${env?.page?.devicePixelRatio ?? "?"} · locale ${env?.page?.language ?? "?"} · timezone ${env?.page?.timeZone ?? "?"} · 동작 줄이기 ${env?.page?.reducedMotion} · visibilityState ${env?.page?.visibilityState} · 폰트 ${env?.page?.fontsStatus} — 전문은 \`env.json\``,
    `- 실행 계획: 테마 ${(r.plan.themes ?? []).join(", ")} · 크기 ${(r.plan.sizes ?? []).join(", ")} · 프리셋 ${r.plan.presets === false ? "끔" : "켬"} · 프리셋 적용 ${r.plan.presetVia ?? "?"}${r.plan.only ? ` · 범위 제한 \`--only ${r.plan.only.join(",")}\`` : ""}`,
    "",
    "## 1. 분모별 집계",
    "",
    "서로 다른 분모다 — 합치지 않는다. 「찍힘」 은 그 단위의 필수 칸 (Canvas · Preview) 이 전부 파일로 있고 무효 (미검증) 가 아닌 것이다. 빈 화면 · 오류가 난 화면도 찍힌 것으로 세고 아래 목록에 따로 적는다.",
    "",
  );
  table(
    ["분모", "코드의 수", "찍힘", "못 찍음"],
    [
      [
        "삽입 경로 (`CHART_DESCRIPTORS`)",
        r.den.insertPaths,
        r.counts.pathsDone,
        r.pathsMissing.join(", ") || "—",
      ],
      [
        "유형 (`CHART_TYPE_DESCRIPTORS`)",
        r.den.types,
        r.counts.typesDone,
        r.den.paths
          .filter((p) => p.isTypeRow && r.pathsMissing.includes(p.paletteId))
          .map((p) => p.chartType)
          .join(", ") || "—",
      ],
      [
        "프리셋 — ② auto × light",
        r.den.presets,
        r.counts.presetsG2,
        some(r.presetsMissing("g2")),
      ],
      [
        `프리셋 — ③ 640×360·320×180 × light·dark${r.groups[2].required ? "" : " (이번 계획 밖)"}`,
        r.den.presets,
        r.counts.presetsG3,
        some(r.presetsMissing("g3")),
      ],
      [
        `프리셋 — ④ auto × dark${r.groups[3].required ? "" : " (이번 계획 밖)"}`,
        r.den.presets,
        r.counts.presetsG4,
        some(r.presetsMissing("g4")),
      ],
    ],
  );
  // 분모 (코드) 와 찍은 빌드가 같은 판인가 — 제품 화면이 보인 목록으로 따로 센다.
  const entries = r.pathEntries.filter((e) => e.insert);
  const typeEntries = entries.filter((e) => e.isTypeRow);
  const menuTotal = typeEntries.reduce(
    (n, e) => n + (e.insert.panelPresetItems?.length ?? 0),
    0,
  );
  const menuDiffer = entries.filter(
    (e) => e.insert.panelItemsMatchCode === false,
  );
  const paletteAmbiguous = entries.filter(
    (e) => e.insert.palette?.matches !== 1,
  );
  const sameNamed = entries.filter(
    (e) => (e.insert.palette?.sameNameElsewhere ?? 0) > 0,
  );
  const creationDiffer = entries.filter(
    (e) => (e.insert.creationMismatch ?? []).length > 0,
  );
  add("### 분모 대조 — 코드 ↔ 서빙한 빌드의 화면", "");
  table(
    ["대조", "결과"],
    [
      [
        "팔레트가 「chart」 검색에 보인 항목 ↔ 코드의 삽입 경로 이름",
        env?.palette
          ? `팔레트 ${env.palette.listed}개 · 코드 ${r.den.insertPaths}개 · 팔레트에 없는 경로 ${some(env.palette.missingInPalette)} · 코드에 없는 항목 ${some(env.palette.extraInPalette)}`
          : "기록 없음",
      ],
      [
        "삽입할 때 이름이 같은 팔레트 항목 수 (1 이어야 한다)",
        `${entries.length - paletteAmbiguous.length} / ${entries.length} 경로가 1개${paletteAmbiguous.length ? ` — 아닌 경로 ${some(paletteAmbiguous.map((e) => e.paletteId))}` : ""}`,
      ],
      [
        "다른 분류에 같은 이름의 팔레트 항목이 있는 경로 (참고 — 하니스는 Charts 분류 안에서 고른다)",
        `${some(sameNamed.map((e) => e.paletteId))} (기록한 경로 ${entries.filter((e) => e.insert.palette?.sameNameElsewhere !== undefined).length} / ${entries.length})`,
      ],
      [
        "Design 패널 프리셋 메뉴의 항목 ↔ 코드의 그 유형 프리셋 (id · 순서)",
        `${entries.length - menuDiffer.length} / ${entries.length} 경로 일치 · 유형 ${typeEntries.length}개의 메뉴 항목 합 ${menuTotal} (코드 ${r.den.presets})${menuDiffer.length ? ` — 다른 경로 ${some(menuDiffer.map((e) => e.paletteId))}` : ""}`,
      ],
      [
        "삽입된 노드의 props ↔ 그 경로의 생성 props (`createChartInitialProps` + family 표본)",
        `${entries.length - creationDiffer.length} / ${entries.length} 경로 일치${creationDiffer.length ? ` — 다른 경로 ${creationDiffer.map((e) => `${e.paletteId} (${e.insert.creationMismatch.join(", ")})`).join("; ")}` : ""}`,
      ],
    ],
  );
  add("### 캡처 칸 수 (칸 = 화면 × 소비자)", "");
  table(
    [
      "범위",
      "기대 칸",
      "이번 계획의 필수 칸",
      "정상",
      "빈 화면",
      "오류",
      "미검증",
      "파일 없음",
      "누락",
    ],
    r.groups.map((g) => [
      g.label,
      g.expected,
      g.requiredCells,
      g.ok,
      g.blank,
      g.error,
      g.unverified,
      g.fileMissing,
      g.missing,
    ]),
  );
  add(
    `캡처 파일 총수 (무효 아닌 칸): **${r.counts.files}** / 기대 ${r.cells.length} (필수 ${r.cells.filter((c) => c.required).length}).`,
    "",
  );
  if (r.extra.length)
    add(
      `분모에 없는 색인 행 ${r.extra.length}개 (코드와 색인이 다른 판일 수 있다): ${r.extra.slice(0, 10).join(", ")}`,
      "",
    );
  if (r.duplicates.length)
    add(`같은 칸의 색인 행이 둘 이상: ${r.duplicates.length}개`, "");

  add("## 2. 오류 · 빈 화면 · 미검증 · 누락", "");
  for (const verdict of [
    "missing",
    "file-missing",
    "unverified",
    "blank",
    "error",
  ]) {
    const own = r.problems.filter((c) => c.verdict === verdict);
    add(`### ${VERDICT_LABEL[verdict]} — ${own.length}칸`, "");
    if (!own.length) {
      add("없음.", "");
      continue;
    }
    // 유형 단위로 접는다 — 한 유형이 통째로 빠지면 한 줄.
    const byPath = new Map();
    for (const c of own) {
      const list = byPath.get(c.paletteId) ?? [];
      list.push(c);
      byPath.set(c.paletteId, list);
    }
    for (const [paletteId, list] of byPath) {
      const total = r.cells.filter(
        (c) => c.required && c.paletteId === paletteId,
      ).length;
      if (list.length === total && total > 4) {
        add(`- \`${paletteId}\` — 필수 ${total}칸 전부`);
        continue;
      }
      for (const c of list.slice(0, 40))
        add(
          `- ${cellName(c)}${c.reasons.length ? ` — ${c.reasons.join(", ")}` : ""}${c.row?.file ? ` — \`${c.row.file}\`` : ""}`,
        );
      if (list.length > 40)
        add(`- … \`${paletteId}\` 외 ${list.length - 40}칸`);
    }
    add("");
  }
  if (r.failures.length) {
    add("### 실행 실패 (화면을 만들지 못한 단계)", "");
    for (const f of r.failures)
      add(
        `- \`${f.paletteId}\` · ${f.stage} — ${String(f.message).split("\n")[0]}${f.screenshot ? ` — \`${f.screenshot}\`` : ""}`,
      );
    add("");
  }

  add("## 3. 프리셋 재판별", "");
  const judgedUnits = r.rejudge.filter((u) => u.screens > 0);
  const okUnits = judgedUnits.filter((u) => u.ok);
  add(
    `프리셋을 적용한 뒤 그 props 를 \`getChartPresetId\` 가 같은 프리셋으로 다시 읽는가 — 기준 화면은 auto × light. **${okUnits.length} / ${r.den.presets}** (측정한 프리셋 ${judgedUnits.length}).`,
    "",
    "- `source` = 분모와 같은 코드의 `getChartPresetId(유형, 노드의 해석된 props)` (Node 에서 계산)",
    "- `panel` = 서빙한 빌드의 Design 패널이 프리셋 메뉴에 ✓ 로 표시한 항목 (제품 자신의 판정, 없으면 `custom`)",
    "",
  );
  const unmeasured = r.rejudge.filter((u) => u.screens === 0);
  if (unmeasured.length)
    add(
      `측정하지 못한 프리셋 ${unmeasured.length}개: ${some(unmeasured.map((u) => `${u.chartType}/${u.preset}`))}`,
      "",
    );
  const badUnits = judgedUnits.filter((u) => !u.ok || u.badScreens.length);
  if (badUnits.length) {
    table(
      ["유형", "프리셋", "source", "panel", "다른 화면"],
      badUnits.map((u) => [
        u.chartType,
        u.preset,
        u.source ?? "(auto × light 화면 없음)",
        u.panel ?? "(읽지 않음)",
        u.badScreens
          .map((s) => `${s.theme}/${s.size}→${s.source}/${s.panel ?? "-"}`)
          .join(" ") || "—",
      ]),
    );
  } else if (judgedUnits.length) add("측정한 프리셋 중 어긋난 것 없음.", "");
  if (r.propsDrift.length) {
    add(
      "### 적용 순서에 따라 props 가 달라진 프리셋",
      "",
      "같은 프리셋을 light pass 와 dark pass 에서 각각 적용했는데 노드의 해석된 props (data 제외) 가 다르다.",
      "",
    );
    for (const d of r.propsDrift)
      add(`- \`${d.paletteId}\` / ${d.preset} — ${d.hashes.join(" · ")}`);
    add("");
  } else if (judgedUnits.length)
    add(
      "같은 프리셋을 테마 pass 마다 다시 적용했을 때 props (data 제외) 는 모두 같았다 (적용 순서 의존 0건).",
      "",
    );

  add("### 삽입 직후의 프리셋 판정", "");
  table(
    ["삽입 경로", "유형", "source", "panel"],
    r.animation.map((a) => [
      a.paletteId,
      a.chartType,
      a.insertJudged?.source ?? "측정 없음",
      a.insertJudged?.panel ?? "—",
    ]),
  );

  if (r.crossCheck.length) {
    add("### 프리셋 적용 경로 대조", "");
    add(
      "같은 유형을 새 프로젝트에 다시 넣고 다른 경로로 프리셋을 적용해 노드의 해석된 props 를 본 실행과 대조한다.",
      "",
    );
    table(
      ["유형", "본 실행", "대조 경로", "프리셋", "같음", "다른 키"],
      r.crossCheck.flatMap((c) =>
        c.error
          ? [[c.chartType, c.primaryVia, c.via, "—", "실패", esc(c.error)]]
          : c.presets.map((p) => [
              c.chartType,
              c.primaryVia,
              c.via,
              p.id,
              p.equal ? "같음" : "**다름**",
              p.diff?.length
                ? p.diff
                    .map(
                      (d) =>
                        `${d.key}: ${JSON.stringify(d.primary)} ↔ ${JSON.stringify(d.other)}`,
                    )
                    .join("; ")
                : "—",
            ]),
      ),
    );
  }

  add("## 4. 삽입 경로별 진입 애니메이션 초기 props", "");
  add(
    `공통값 (가장 많은 조합): \`${r.commonAnimation ?? "측정 없음"}\` (isAnimationActive · animationDuration · animationEasing · animationBegin).`,
    "",
  );
  const deviating = r.animation.filter(
    (a) => a.measured && r.animationKey(a) !== r.commonAnimation,
  );
  add(
    deviating.length
      ? `공통값에서 벗어난 삽입 경로 ${deviating.length}개: ${deviating.map((a) => `\`${a.paletteId}\` (${r.animationKey(a)})`).join(", ")}`
      : "공통값에서 벗어난 삽입 경로 없음.",
    "",
  );
  table(
    [
      "삽입 경로",
      "유형",
      "family",
      "isAnimationActive",
      "duration",
      "easing",
      "begin",
      "공통값",
    ],
    r.animation.map((a) => [
      a.paletteId,
      a.chartType,
      a.family ?? "series",
      a.measured ? String(a.isAnimationActive) : "측정 없음",
      a.measured ? String(a.animationDuration) : "",
      a.measured ? String(a.animationEasing) : "",
      a.measured ? String(a.animationBegin) : "",
      a.measured
        ? r.animationKey(a) === r.commonAnimation
          ? "같음"
          : "**다름**"
        : "",
    ]),
  );

  add("## 5. 관찰 (판정 아님 — 눈으로 볼 후보)", "");
  const insertScreens = r.screens.filter(
    (s) => s.state === "insert" && s.theme === "light",
  );
  const withDiff = r.screens
    .filter((s) => typeof s.cross?.diffRatio === "number")
    .sort((a, b) => b.cross.diffRatio - a.cross.diffRatio);
  add(
    "Canvas ↔ Preview 픽셀 차이 (pixelmatch threshold 0.1, 같은 크기일 때만) 는 글자 안티에일리어싱도 세므로 값이 크다고 결함은 아니다. 큰 순서로 훑어볼 후보만 적는다.",
    "",
  );
  if (withDiff.length)
    table(
      ["화면", "차이 비율", "Canvas", "Preview"],
      withDiff
        .slice(0, 25)
        .map((s) => [
          `${s.paletteId} · ${s.state === "insert" ? "삽입" : s.preset} · ${s.theme} · ${s.size}`,
          `${(s.cross.diffRatio * 100).toFixed(2)}%`,
          `\`${s.cross.canvasFile}\``,
          `\`${s.cross.previewFile}\``,
        ]),
    );
  const sizeMismatch = r.screens.filter((s) =>
    (s.issues ?? []).includes("size-mismatch"),
  );
  add(
    sizeMismatch.length
      ? `Canvas 상자와 Preview 상자의 크기가 1px 넘게 다른 화면 ${sizeMismatch.length}개: ${sizeMismatch
          .slice(0, 20)
          .map(
            (s) => `${s.paletteId}/${s.preset ?? "삽입"}/${s.theme}/${s.size}`,
          )
          .join(", ")}`
      : "Canvas 상자와 Preview 상자의 크기는 모든 화면에서 1px 안으로 같았다.",
    "",
  );
  const overflow = r.screens.filter((s) =>
    (s.issues ?? []).includes("overflow"),
  );
  add(
    overflow.length
      ? `Preview 의 SVG 내용이 차트 상자 밖으로 2px 넘게 나간 화면 ${overflow.length}개 (잘림 · 넘침 후보): ${overflow
          .slice(0, 30)
          .map(
            (s) => `${s.paletteId}/${s.preset ?? "삽입"}/${s.theme}/${s.size}`,
          )
          .join(", ")}${overflow.length > 30 ? " …" : ""}`
      : "Preview 의 SVG 내용이 차트 상자 밖으로 나간 화면 없음 (2px 기준).",
    "",
  );
  if (insertScreens.length) {
    add("### 삽입 직후 Preview 측정 요약 (auto × light)", "");
    table(
      ["삽입 경로", "상자", "svg 글자", "범례", "path", "rect", "circle"],
      insertScreens.map((s) => [
        s.paletteId,
        s.summary ? `${s.summary.width}×${s.summary.height}` : "—",
        s.summary?.texts ?? "—",
        s.summary?.legend ?? "—",
        s.summary?.path ?? "—",
        s.summary?.rect ?? "—",
        s.summary?.circle ?? "—",
      ]),
    );
  }
  add(
    "## 6. 판정",
    "",
    r.failing.length
      ? `**실패** — 이번 계획의 필수 칸 중 누락 · 파일 없음 · 미검증 ${r.failing.length}칸.`
      : "**통과** — 이번 계획의 필수 칸에 누락 · 파일 없음 · 미검증 0칸.",
    "",
  );
  return `${lines.join("\n")}\n`;
}

export function renderHtml({ report, index, env }) {
  const r = report;
  const byKey = new Map(r.cells.map((c) => [cellKey(c), c]));
  const themes = THEMES;
  const thumb = (cell) => {
    if (!cell) return `<div class="shot none">—</div>`;
    if (
      !cell.row ||
      cell.verdict === "missing" ||
      cell.verdict === "file-missing"
    )
      return `<div class="shot none">${cell.required ? VERDICT_LABEL[cell.verdict] : "계획 밖"}</div>`;
    const flag =
      cell.verdict === "ok" ? "" : ` <b>${VERDICT_LABEL[cell.verdict]}</b>`;
    return `<a class="shot ${cell.verdict}" href="${esc(cell.row.file)}" title="${esc(cellName(cell))}"><img loading="lazy" src="${esc(cell.row.file)}" alt="${esc(cellName(cell))}"><span>${cell.consumer === "canvas" ? "Canvas" : "Preview"}${flag}</span></a>`;
  };
  const pair = (base) =>
    `<div class="pair">${CONSUMERS.map((consumer) => thumb(byKey.get(cellKey({ ...base, consumer })))).join("")}</div>`;
  const sections = r.den.paths.map((p) => {
    const entry = r.pathEntries.find((x) => x.paletteId === p.paletteId);
    const insert = themes
      .map(
        (theme) =>
          `<td><div class="cap">${theme}</div>${pair({ paletteId: p.paletteId, state: "insert", preset: null, theme, size: "auto" })}</td>`,
      )
      .join("");
    const presetRows = p.presets
      .map((preset) => {
        const cols = SIZES.flatMap((size) =>
          themes.map(
            (theme) =>
              `<td>${pair({ paletteId: p.paletteId, state: "preset", preset: preset.id, theme, size })}</td>`,
          ),
        ).join("");
        const judge = r.rejudge.find(
          (u) => u.paletteId === p.paletteId && u.preset === preset.id,
        );
        return `<tr><th>${esc(preset.label)}<small>${esc(preset.id)}${judge && !judge.ok ? `<br><b>재판별 ${esc(judge.source ?? "?")}/${esc(judge.panel ?? "-")}</b>` : ""}</small></th>${cols}</tr>`;
      })
      .join("");
    const head = SIZES.flatMap((size) =>
      themes.map((theme) => `<th>${size} · ${theme}</th>`),
    ).join("");
    const anim = entry?.insert?.animation;
    return `<section id="${esc(p.paletteId)}"><h2>${esc(p.label)} <small>${esc(p.paletteId)} · ${esc(p.chartType)} · ${esc(p.family ?? "series")}${anim ? ` · 애니메이션 ${esc(anim.isAnimationActive)}/${esc(anim.animationDuration)}ms/${esc(anim.animationEasing)}/${esc(anim.animationBegin)}` : ""}${entry?.insert?.judged ? ` · 삽입 판정 ${esc(entry.insert.judged.source)}` : ""}${entry?.status && entry.status !== "ok" ? ` · <b>${esc(entry.status)}</b>` : ""}</small></h2>
<table class="insert"><tr><th>삽입 직후<small>auto</small></th>${insert}</tr></table>
${p.presets.length ? `<table class="presets"><tr><th>프리셋</th>${head}</tr>${presetRows}</table>` : `<p class="note">프리셋은 유형 <a href="#chart-${esc(p.chartType)}">${esc(p.chartType)}</a> 에서 센다 (이 삽입 경로는 별칭).</p>`}
</section>`;
  });
  const nav = r.den.paths
    .map((p) => `<a href="#${esc(p.paletteId)}">${esc(p.label)}</a>`)
    .join("");
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<title>ADR-352 Chart 화면 — ${esc(index.arm)}</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; font: 13px/1.45 system-ui, sans-serif; background: #8a8a8a; color: #111; }
  header { position: sticky; top: 0; z-index: 2; background: #f4f4f4; padding: 8px 16px; border-bottom: 1px solid #bbb; }
  header h1 { margin: 0 0 4px; font-size: 15px; }
  header p { margin: 0; color: #444; }
  nav { display: flex; flex-wrap: wrap; gap: 2px 10px; margin-top: 6px; }
  nav a, .note a { color: #0b4fb3; text-decoration: none; }
  section { margin: 14px 16px; padding: 10px 12px; background: #efefef; border-radius: 6px; overflow-x: auto; scroll-margin-top: 120px; }
  h2 { margin: 0 0 8px; font-size: 14px; }
  h2 small, th small { display: block; font-weight: 400; color: #555; font-size: 11px; }
  table { border-collapse: collapse; margin-bottom: 8px; }
  th, td { padding: 4px 6px; vertical-align: top; text-align: left; font-size: 11px; }
  .presets tr + tr { border-top: 1px solid #cfcfcf; }
  .pair { display: flex; gap: 4px; }
  .cap { color: #555; margin-bottom: 2px; }
  .shot { display: block; width: 176px; text-decoration: none; color: #333; }
  .shot img { display: block; width: 176px; height: 99px; object-fit: contain; background: #bdbdbd; border: 1px solid #999; }
  .insert .shot, .insert .shot img { width: 360px; }
  .insert .shot img { height: 203px; }
  .shot span { font-size: 10px; }
  .shot.none { height: 99px; display: grid; place-items: center; border: 1px dashed #777; color: #600; background: #d9d9d9; }
  .shot.blank img, .shot.error img, .shot.unverified img { border: 2px solid #c22; }
  b { color: #b00020; }
  .note { margin: 0; color: #555; }
</style></head><body>
<header><h1>ADR-352 Chart 제품 화면 — arm ${esc(index.arm)}</h1>
<p>빌드 ${esc(r.heads.join(", "))} · Chromium ${esc(env?.browser?.version)} · 삽입 경로 ${r.counts.pathsDone}/${r.den.insertPaths} · 유형 ${r.counts.typesDone}/${r.den.types} · 프리셋 ② ${r.counts.presetsG2}/${r.den.presets} · ③ ${r.counts.presetsG3}/${r.den.presets} · 캡처 ${r.counts.files} · 그림을 누르면 원본. 집계는 <a href="summary.md">summary.md</a></p>
<nav>${nav}</nav></header>
${sections.join("\n")}
</body></html>
`;
}

/** 색인을 읽어 summary.md · index.html 을 쓴다. */
export async function writeReport({
  outDir,
  indexFile = path.join(outDir, "index.json"),
  reportDir = outDir,
  sourceRev,
  authoring,
} = {}) {
  const index = JSON.parse(readFileSync(indexFile, "utf8"));
  const envFile = path.join(outDir, "env.json");
  const env = existsSync(envFile)
    ? JSON.parse(readFileSync(envFile, "utf8"))
    : null;
  const rev =
    sourceRev === undefined ? (env?.descriptorSource?.rev ?? null) : sourceRev;
  const loaded = authoring ?? (await loadChartAuthoring({ rev: rev || null }));
  const den = chartDenominators(loaded.mod);
  const report = buildReport({ index, den, outDir });
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(
    path.join(reportDir, "summary.md"),
    renderSummary({ report, index, env }),
  );
  // (그림 경로는 --out 기준 상대 경로라, 다른 폴더에 쓰는 대조군은 페이지를 만들지 않는다.)
  if (path.resolve(reportDir) === path.resolve(outDir))
    writeFileSync(
      path.join(reportDir, "index.html"),
      renderHtml({ report, index, env }),
    );
  return report;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) throw new Error(`알 수 없는 인자 ${key}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--"))
      throw new Error(`${key} 에 값이 없다`);
    args[key.slice(2)] = value;
    i++;
  }
  return args;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.out) {
    console.error(
      "사용법: node apps/builder/scripts/adr352-chart-visual-report.mjs --out <dir> [--index <file>] [--report-dir <dir>] [--source-rev <rev>]",
    );
    process.exit(2);
  }
  const outDir = path.resolve(args.out);
  const report = await writeReport({
    outDir,
    indexFile: args.index ? path.resolve(args.index) : undefined,
    reportDir: args["report-dir"] ? path.resolve(args["report-dir"]) : outDir,
    sourceRev: args["source-rev"],
  });
  const c = report.counts;
  console.log(
    `삽입 경로 ${c.pathsDone}/${report.den.insertPaths} · 유형 ${c.typesDone}/${report.den.types} · 프리셋 ② ${c.presetsG2}/${report.den.presets} · ③ ${c.presetsG3}/${report.den.presets} · ④ ${c.presetsG4}/${report.den.presets} · 캡처 ${c.files}`,
  );
  for (const verdict of [
    "missing",
    "file-missing",
    "unverified",
    "blank",
    "error",
  ]) {
    const own = report.problems.filter((x) => x.verdict === verdict);
    if (own.length)
      console.log(
        `${VERDICT_LABEL[verdict]} ${own.length}칸 — ${[...new Set(own.map((x) => x.paletteId))].slice(0, 12).join(", ")}`,
      );
  }
  const judged = report.rejudge.filter((u) => u.screens > 0);
  console.log(
    `프리셋 재판별 ${judged.filter((u) => u.ok).length}/${report.den.presets} (측정 ${judged.length}) · 화면 단위로 어긋난 프리셋 ${judged.filter((u) => u.badScreens.length).length}`,
  );
  console.log(
    `summary: ${path.join(args["report-dir"] ? path.resolve(args["report-dir"]) : outDir, "summary.md")}`,
  );
  // (종료 코드는 「기준선이 온전히 찍혔는가」 만 — 프리셋 판정 · 빈 화면 같은 제품 관찰은 summary 에 적는다.)
  process.exit(report.failing.length ? 1 : 0);
}
