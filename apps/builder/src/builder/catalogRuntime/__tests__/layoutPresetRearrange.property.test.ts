import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogStorage } from "../storage";
import { PRESET_ORDER } from "../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import {
  failureText,
  freshMainBoxes,
  openPresetLayout,
  presetScenario,
  runPresetScenario,
  violationText,
  type PresetScenario,
  type PresetScenarioHost,
  type ScenarioViolation,
} from "./support/layoutPresetScenario";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 레이아웃 프리셋 「재배치」 — 경우 표 (`.claude/rules/review-loop-closure.md` §7).
 *
 * 사례 시험 (`layoutPresetRearrange.test.ts`) 은 손으로 고른 조합만 본다. 이 파일은 아래 표의 입력 축을
 * 무작위로 엮어 (`support/layoutPresetScenario.ts` `presetScenario`) 실제 workspace · 엔진에서 실행하고
 * 불변식을 잰다. 나중에 빠진 경우가 나오면 사례 하나를 더하지 않고 **축의 값**을 더한다.
 *
 * 불변식 (N) — 무엇이 유지돼야 하나
 *
 * | 번호 | 불변식                                                                                         | 재는 방법                                                                 |
 * | ---- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
 * | N1   | 작성자가 만든 것은 사라지지 않는다 — 요소 · 이벤트 · 변수 · 가리킴을 받는 부품 · 페이지 내용 ·  | 만든 entry 가 문서에 있고 레이아웃 (또는 페이지) 에 달려 있다 · 두 자식의 |
 * |      | 안쪽 배치 (가로 · 세로) · 안쪽 프리셋 · 칠 · 원본 부품에 붙인 이름 · 직접 고친 열 크기          | 가로/세로 관계가 적용 전과 같다 · 칠 값이 그 Slot (또는 대신 선 부품) 에  |
 * | N2   | 본문의 직속 요소 · Slot 이 서로 겹치지 않는다                                                   | 세 폭에서 상자 교차 0 (앱 틀의 머리글 ↔ 화면 높이 옆 메뉴는 설계상 겹침)  |
 * | N3   | 모든 요소가 페이지 안에 보인다                                                                  | 본문 폭 = 화면 폭 · 상자가 본문 상자 안 · 작성자 요소의 상자가 0 이       |
 * |      |                                                                                                | 아니다 · 본문 직속 요소의 높이 = 준 높이                                  |
 * | N4   | 본문 (`main`) 이 무너지지 않는다 · 뒤에 놓인 요소에 높이를 내주지 않는다                        | 폭 ≥ 60 · 빈 `main` 의 높이 ≥ 60 (빈 Slot 하한) · 뒤에 직속 요소가 있으면 |
 * |      |                                                                                                | 높이 ≥ 새 프리셋의 높이 · `main` 밖 Slot 을                               |
 * |      |                                                                                                | 건드리지 않았으면 x · 폭이 새로 적용한 프리셋과 같다                      |
 * | N5   | Canvas 와 Preview 의 좌표가 같다                                                                | 브라우저 시험 `tests/parity/layoutPresetRearrange.property.browser.test.ts` |
 * | N6   | 한 번의 조작은 실행 취소 한 번으로 돌아간다                                                     | history +1 · Undo 뒤 문서 = 전 · Redo 뒤 문서 = 후                        |
 * | N7   | 같은 프리셋을 다시 적용해도 달라지지 않는다                                                     | 문서 전체 JSON 동일 — 적용 직후 (덮어쓰기는 재배치를 한 번 적용한         |
 * |      |                                                                                                | 뒤부터) · 본문 조작 뒤마다                                                |
 * | N8   | `main` 앞에 둔 것은 위, 뒤에 둔 것은 아래 — 위아래 순서는 본문의 자식 순서다 · 작성자가 옮긴    | 적용 전 자리 · 조작이 정한 자리와 `main` 의 y · 직속 요소 ↔ 머리글 ·      |
 * |      | Slot 순서는 그 조작에서 되돌려지지 않는다 · 자리를 지정하지 않고 넣으면 바닥글 앞               | 바닥글 · 다른 직속 요소의 y 순서 · 옮긴 직후의 자식 순서                  |
 *
 * 입력 축 (A) — 무엇을 바꿔 가며 보나
 *
 * | 번호 | 축                       | 값                                                                                                  |
 * | ---- | ------------------------ | --------------------------------------------------------------------------------------------------- |
 * | A1   | 프리셋 쌍 (전 → 후)      | 19 × 19 (`PRESET_ORDER`) — 쌍마다 한 경우씩 전수 + 무작위                                           |
 * | A2   | 화면 폭                  | desktop 1920 · tablet 768 · mobile 390 — 모든 경우에서 셋 다 잰다                                   |
 * | A3   | Slot 내용                | 프리셋 그대로 · 요소 · 안쪽 배치만 · 방향 + 요소 둘 · 정렬만 + 요소 둘 · 칠 · 변수 · 이벤트 · 다른  |
 * |      |                          | 요소가 가리키는 부품 · 페이지가 넣은 내용 · 안쪽 프리셋 (원본 부품 Slot 은 이름 변경 · 가리킴)      |
 * | A4   | 본문 직속 요소 (0 ~ 3)   | 자리 (맨 앞 · main 앞 · main 뒤 · 맨 끝 · 지정 안 함) × 폭 (자동 · 200px · 100%) × 높이 (24 · 40 · 800) ×        |
 * |      |                          | `absolute`                                                                                          |
 * | A5   | 적용 방식                | 재배치 · 덮어쓰기 · 병합                                                                            |
 * | A6   | 자리 없는 Slot           | 따로 유지 · 고를 수 있는 Slot 중 하나로 옮김                                                        |
 * | A7   | 적용 뒤 조작 (0 ~ 3)     | 추가 · 이동 (본문 안 · main 안으로) · 삭제 · `absolute` 로 바꿈                                     |
 * | A8   | 작성자가 직접 바꾼 배치  | 없음 · 첫 열을 300px 로 · 모든 열을 1fr 로 · main 을 새 열로 옮김 (패널 · 끌기) · main 을 맨 앞으로 (적용 전 ·    |
 * |      |                          | 적용 뒤 각각) · main 의 높이를 500 (전체 ·
 * |      |                          | mobile 만) · 100% 로 · 최소 높이를 100vh 로 · 트랙을 Grid 패널 문법으로                                                                                       |
 *
 * 축과 불변식이 만나지 않는 칸 (재지 않는 것과 그 이유)
 *
 * - 덮어쓰기 × N1: 기존 Slot 과 그 안의 레이아웃 내용은 지운다 (그 방식의 뜻) — 본문 직속 요소와 페이지
 *   내용만 잰다.
 * - 병합 × N2 ~ N5 · N7 · N8 · A7: 병합은 「있는 Slot 은 그대로, 새 이름만 더한다」 라 자리를 주지 않는다 —
 *   적용 한 번의 N1 · N6 만 재고 적용 뒤 조작은 하지 않는다.
 * - `absolute` 요소 (A4 · A7) × N2 · N3 · N8: 페이지 위에 겹쳐 둔 것이라 자리 · 겹침을 재지 않는다 — N1 ·
 *   N5 · N6 · N7 만.
 * - 빈 Slot 의 안쪽 배치 × N1: 같은 이름의 원본 부품이 대신 서면 칠만 그 부품이 받는다 (안쪽 배치는 Frame 의
 *   것이다). 이름이 없는 프리셋에서는 묻지 않고 따로 남는다 (사용자 결정 2027-01-01).
 * - 정렬만 둔 Slot 에 `display` 가 없던 경우 × N1 안쪽 배치: 그 정렬은 하는 일이 없었고 새 프리셋이 Slot 을
 *   배치한다 — 재지 않는다.
 * - 본문 **앞** 의 큰 요소 × N4: `main` 은 앞에 놓인 요소만큼 낮아진다 (빈 `main` 은 60 까지). 뒤에 놓인
 *   요소만 페이지를 늘린다 (사용자 결정 2027-01-01) — 그때 `main` 의 최소 높이는 화면 높이 (`100vh`) 라
 *   머리글이 있으면 그만큼 (56) 높아진다. Slot 안쪽에 적용한 프리셋의 `main` 은 화면을 채우는 것이 아니라
 *   대상이 아니고, 격자의 카드 하나인 `main` (Dashboard · Settings content) 도 아니다.
 * - 작성자가 직접 바꾼 배치 (A8, 적용 뒤) × N4 · N7 · N8: 프리셋의 자리가 아니라 작성자의 자리다. 거기
 *   넣은 요소는 전체 폭의 새 줄로 맨 아래에 놓이고 있던 것은 움직이지 않는다 (사용자 결정 2027-01-01 —
 *   `mainMoved` 에서 폭 · 있던 것의 자리를 잰다). 새로 겹치는 것이 없는지 (N2) · 바꾼 것이 남는지와 N1 ·
 *   N5 · N6 도 잰다.
 * - `main` 밖의 Slot 으로 옮긴 원본 부품 (App header 등) · `main` 으로 옮긴 둘 이상 (격자 프리셋은 하나 이상) × N3 상자 · N4 폭:
 *   부품의 최소 폭이 그 Slot 의 열보다 넓거나, 가로로 둔 `main` 안에 나란히 서서 화면보다 넓을 수 있다.
 *   (따로 유지한 영역은 tablet 에서 줄로 내려가므로 잰다.)
 * - 작성자의 정렬 값이 프리셋이 쓰는 값과 같은 경우 × N1 안쪽 배치: 값으로는 누구 것인지 가릴 수 없어
 *   프리셋의 것으로 읽고, Slot 은 새 프리셋의 배치를 받는다.
 *
 * 실행
 *
 * - 기본: 표가 찾은 경우 (`FOUND`) + 정해 둔 seed 로 쌍 전수 (361) + 무작위 (`PRESET_TABLE_RUNS`, 기본
 *   60). 무작위는 실패를 seed · 경로와 함께 줄어든 경우 하나로 보고하고, 쌍 전수는 줄이지 않고 실패한
 *   경우를 다섯까지 그대로 낸다.
 * - 다시 점검: `PRESET_TABLE_SEED=random PRESET_TABLE_RUNS=2000` — 다른 경우를 뽑는다.
 * - 한 경우 다시 보기: `PRESET_TABLE_CASE='<실패가 적은 JSON>'` — 단계 · 폭마다 잰 상자를 함께 낸다
 *   (`--silent=false`).
 * - 한꺼번에 모으기: `PRESET_TABLE_SURVEY=3000` — 첫 실패에서 멈추지 않고 위반을 원인별로 세어
 *   `PRESET_TABLE_SURVEY_OUT` (기본 표준 출력) 에 적는다.
 */
const SEED =
  process.env.PRESET_TABLE_SEED === "random"
    ? Math.floor(Math.random() * 2 ** 31)
    : Number(process.env.PRESET_TABLE_SEED ?? 20270101);
const RUNS = Number(process.env.PRESET_TABLE_RUNS ?? 60);
const SURVEY = Number(process.env.PRESET_TABLE_SURVEY ?? 0);
const CASE = process.env.PRESET_TABLE_CASE;

let host: PresetScenarioHost;
let fresh: ReturnType<typeof freshMainBoxes>;
beforeAll(async () => {
  const library = await buildCodeCatalogLibrary();
  host = {
    library,
    engine: await nodeLayoutEngine(),
    storage: () => new CatalogStorage(indexedDB, `preset-${Math.random()}`),
  };
  fresh = freshMainBoxes({ ...host, engine: await nodeLayoutEngine() });
});

/**
 * The cases the table found broken (2027-01-01), one per cause — kept so each fix has a case that
 * fails without it. They are points of the input axes, not tests of their own: a new omission is a new
 * axis value in `presetScenario`.
 */
const base: PresetScenario = {
  from: "content-single",
  to: "content-single",
  mode: "rearrange",
  slots: ["asPreset"],
  loose: [],
  authorBefore: "none",
  leftover: [0],
  authorAfter: "none",
  after: [],
};
const band = { width: "full", height: 24, absolute: false } as const;
const FOUND: Record<string, Partial<PresetScenario>> = {
  "N1 — a slot's own variable, when it holds only what the preset put there": {
    from: "app-shell-sub",
    to: "content-settings",
    slots: ["asPreset", "asPreset", "variable", "asPreset"],
  },
  "N1 — a slot's own event, when it holds only what the preset put there": {
    from: "dashboard",
    to: "content-single",
    slots: ["event", "asPreset", "asPreset"],
  },
  "N1 — the author's direction keeps the display a preset wrote": {
    from: "content-index",
    to: "sidebar-right",
    slots: ["innerElement", "asPreset"],
  },
  "N7 — the author's display is not a preset's on the second apply": {
    from: "sidebar-right",
    to: "content-centered",
    slots: ["innerElement", "asPreset"],
  },
  "N1 — an alignment keeps the column a preset wrote under it": {
    to: "sidebar-left",
    slots: ["alignedElements"],
  },
  "N3 — content moved into a slot the preset hides on a phone": {
    from: "list-detail",
    to: "app-shell-sub",
    slots: ["element", "asPreset"],
    leftover: [1],
  },
  "N4 — an empty main under a large element (app frame)": {
    to: "app-shell",
    loose: [{ ...band, at: "afterMain", height: 800 }],
  },
  "N8 — before `main` in a List-Detail (its `section` is not the content)": {
    from: "sidebar-right",
    to: "list-detail",
    after: [{ kind: "add", loose: { ...band, at: "beforeMain" } }],
  },
  "N8 — what stood before `main` stays above it in a column": {
    from: "app-shell",
    to: "content-single",
    loose: [{ ...band, at: "beforeMain" }],
  },
  "N8 — a replace keeps what stood after `main` below it in a column": {
    from: "dashboard",
    to: "content-feed",
    mode: "replace",
    loose: [{ ...band, at: "afterMain" }],
  },
  "N7 — the order after an element is put before `main`": {
    to: "dashboard",
    after: [{ kind: "add", loose: { ...band, at: "beforeMain" } }],
  },
  "N7 — one placed over the page keeps its place among the children": {
    to: "dashboard",
    loose: [{ ...band, at: "end" }],
    after: [{ kind: "add", loose: { ...band, at: "first", absolute: true } }],
  },
  "N7 — a row again when the last one across it is deleted": {
    to: "sidebar-right",
    loose: [{ ...band, at: "end" }],
    after: [{ kind: "delete", which: 0 }],
  },
  "N7 — a row with another area kept, when the last one across it is deleted": {
    from: "content-settings",
    to: "sidebar-right",
    slots: ["asPreset", "asPreset", "asPreset", "element"],
    loose: [{ ...band, at: "end" }],
    after: [{ kind: "delete", which: 0 }],
  },
  "N7 · N3 — an area's share of a row is its column's, and its width again in the row":
    {
      from: "content-supporting",
      to: "sidebar-left",
      slots: ["asPreset", "element"],
      after: [
        { kind: "add", loose: { ...band, at: "end" } },
        { kind: "delete", which: 0 },
      ],
    },
  "N8 — moving a slot is not put back in the same step": {
    to: "dashboard",
    loose: [{ ...band, at: "end" }],
    authorAfter: "reordered",
  },
  "N1 — a column the author sized stays when the last one across a row is deleted":
    {
      to: "sidebar-left",
      loose: [{ ...band, at: "end" }],
      authorAfter: "tracks",
      after: [{ kind: "delete", which: 0 }],
    },
  "N1 — columns the author made even stay too (the sizes a preset writes, elsewhere)":
    {
      to: "content-supporting",
      loose: [{ ...band, at: "end" }],
      authorAfter: "evenTracks",
      after: [{ kind: "delete", which: 0 }],
    },
  "N7 — a row's columns stay where they stand (a `nav` kept in a List-Detail)":
    {
      from: "app-shell",
      to: "list-detail",
      slots: ["asPreset", "element", "asPreset"],
      after: [{ kind: "add", loose: { ...band, at: "end" } }],
    },
  "N7 — a kept footer under a row a tablet has more (Widget Panel)": {
    from: "holy-grail",
    to: "dashboard-widgets",
    slots: ["asPreset", "asPreset", "asPreset", "asPreset", "element"],
    loose: [{ ...band, width: "auto", at: "afterMain" }],
    after: [{ kind: "add", loose: { ...band, width: "fixed", at: "end" } }],
  },
  // The user's decisions (2027-01-01).
  "N4 — main gives none of its height to what is put under it": {
    to: "app-shell",
    after: [{ kind: "add", loose: { ...band, at: "append", height: 800 } }],
  },
  "N1 · N7 — the author's height of main over the screen's": {
    to: "app-shell",
    loose: [{ ...band, at: "afterMain" }],
    authorAfter: "mainHeight",
    after: [{ kind: "add", loose: { ...band, at: "end" } }],
  },
  "N1 — the author's height of main in a column (and where a row stacks)": {
    to: "list-detail",
    authorBefore: "mainHeight",
  },
  "N1 — a minimum of the author's that is the value written under an element": {
    authorBefore: "mainMinScreen",
    to: "content-index",
    after: [{ kind: "add", loose: { ...band, at: "first" } }],
  },
  "N4 — a height set for the phone only": {
    to: "app-header",
    authorAfter: "mainHeightMobile",
    after: [{ kind: "add", loose: { ...band, at: "append", height: 800 } }],
  },
  "N4 — a height of 100% in a column": {
    to: "app-header",
    authorAfter: "mainHeightFull",
    after: [{ kind: "add", loose: { ...band, at: "append", height: 800 } }],
  },
  "N4 — tracks as the Grid panel writes them": {
    to: "app-shell",
    authorAfter: "panelTracks",
    after: [{ kind: "add", loose: { ...band, at: "append", height: 800 } }],
  },
  "N4 — a high area that is a row under main on a tablet": {
    from: "holy-grail",
    to: "sidebar-left",
    slots: ["asPreset", "asPreset", "asPreset", "innerPreset", "asPreset"],
  },
  "N8 — without a place: before the footer": {
    to: "holy-grail",
    after: [{ kind: "add", loose: { ...band, at: "append" } }],
  },
  "N3 — in the author's own arrangement: a row across, not a hidden column": {
    from: "sidebar-left",
    to: "app-shell-end",
    loose: [{ ...band, at: "beforeMain", height: 800 }],
    authorAfter: "mainMoved",
    after: [
      { kind: "add", loose: { ...band, at: "first" } },
      { kind: "add", loose: { ...band, width: "auto", at: "append" } },
    ],
  },
  "N3 — in a grid `main` was dragged to another cell of": {
    to: "app-shell",
    authorAfter: "mainDragged",
    after: [{ kind: "add", loose: { ...band, at: "append", height: 400 } }],
  },
  "N1 — the author's minimum after what stood under main is deleted": {
    authorBefore: "mainMinScreen",
    after: [
      { kind: "add", loose: { ...band, at: "append" } },
      { kind: "delete", which: 0 },
    ],
  },
  "N1 — an empty slot the author painted or aligned stays": {
    from: "holy-grail",
    slots: ["paint", "innerOnly", "asPreset", "asPreset", "asPreset"],
  },
  "N3 — areas beside a row fit a tablet (App header in a row `main`)": {
    from: "app-shell-sub",
    to: "sidebar-left",
    slots: ["event", "asPreset", "innerElement", "innerElement"],
    leftover: [2, 0],
  },
  "N4 — two wide areas beside a List-Detail on a tablet": {
    from: "content-settings",
    to: "list-detail",
    slots: [
      "asPreset",
      "paint",
      "innerOnly",
      "pointed",
      "pointed",
      "event",
      "asPreset",
    ],
    leftover: [0, 0, 1, 1, 1, 2, 0],
  },
};

async function run(
  scenario: PresetScenario,
  trace?: (line: string) => void,
): Promise<ScenarioViolation[]> {
  try {
    return await runPresetScenario(openPresetLayout(host), scenario, {
      fresh,
      trace,
    });
  } finally {
    host.engine.clear();
  }
}

describe("Layout preset — the case table (property)", () => {
  it.skipIf(SURVEY > 0 || !!CASE).each(Object.entries(FOUND))(
    "found: %s",
    async (_name, found) => {
      expect(violationText(await run({ ...base, ...found }))).toBe("");
    },
  );

  it.skipIf(SURVEY > 0 || !!CASE)(
    "every preset pair holds the invariants (A1 sweep)",
    async () => {
      const failures: string[] = [];
      for (const [row, from] of PRESET_ORDER.entries())
        for (const [column, to] of PRESET_ORDER.entries()) {
          const [scenario] = fc.sample(presetScenario({ from, to }), {
            seed: SEED + row * PRESET_ORDER.length + column,
            numRuns: 1,
          });
          const violations = await run(scenario!);
          if (violations.length)
            failures.push(failureText(scenario!, violations));
        }
      expect(
        `${failures.length} of the pairs\n${failures.slice(0, 5).join("\n\n")}`,
      ).toBe("0 of the pairs\n");
    },
    300_000,
  );

  it.skipIf(SURVEY > 0 || !!CASE)(
    "any mix of the input axes holds the invariants",
    async () => {
      await fc.assert(
        fc.asyncProperty(presetScenario(), async (scenario) => {
          expect(violationText(await run(scenario))).toBe("");
        }),
        { seed: SEED, numRuns: RUNS },
      );
    },
    300_000,
  );

  it.runIf(!!CASE)("one case, with every measured state", async () => {
    const lines: string[] = [];
    const violations = await run(JSON.parse(CASE!) as PresetScenario, (line) =>
      lines.push(line),
    );
    console.log([...lines, "", violationText(violations)].join("\n"));
    expect(violations).toEqual([]);
  });

  it.runIf(SURVEY > 0)(
    "survey: every violation over many cases, by cause",
    async () => {
      const causes = new Map<
        string,
        { count: number; example: PresetScenario; detail: string }
      >();
      let failed = 0;
      const cases = fc.sample(presetScenario(), {
        seed: SEED,
        numRuns: SURVEY,
      });
      for (const scenario of cases) {
        let violations: ScenarioViolation[];
        try {
          violations = await run(scenario);
        } catch (error) {
          violations = [
            {
              invariant: "THROW",
              step: "",
              detail: String((error as Error).message).slice(0, 160),
            },
          ];
        }
        if (violations.length) failed += 1;
        const seen = new Set<string>();
        for (const item of violations) {
          // One cause per case: the ids and numbers of a detail are the case's, not the cause's — and
          // a state that stays broken is reported once, at the step that broke it.
          const cause = `${item.invariant} | ${scenario.mode} | ${item.detail
            .replace(/project:[\w:-]+/g, "<id>")
            .replace(/-?\d+(\.\d+)?/g, "#")}`;
          if (seen.has(cause)) continue;
          seen.add(cause);
          const held = causes.get(cause);
          if (held) held.count += 1;
          else
            causes.set(cause, {
              count: 1,
              example: scenario,
              detail: `${item.step} — ${item.detail}`,
            });
        }
      }
      const report = [
        `seed ${SEED} · cases ${cases.length} · failed ${failed}`,
        ...[...causes]
          .sort(([, a], [, b]) => b.count - a.count)
          .map(
            ([cause, { count, example, detail }]) =>
              `\n${count}× ${cause}\n   ${detail}\n   ${JSON.stringify(example)}`,
          ),
      ].join("\n");
      const out = process.env.PRESET_TABLE_SURVEY_OUT;
      if (out) (await import("node:fs")).writeFileSync(out, report);
      else console.log(report);
    },
    3_600_000,
  );
});
