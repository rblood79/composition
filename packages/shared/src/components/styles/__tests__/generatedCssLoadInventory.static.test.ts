import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-923 Phase 5 후속 잔여 2 (2026-09-03) — `styles/generated/*.css` 로드 인벤토리.
 *
 * 생성기 (`packages/specs/scripts/generate-css.ts`) 는 `structure` 를 가진 catalog rule 마다 파일을
 * 낸다. 그 파일이 실제 DOM 에 도달하는 경로는 두 가지뿐 — `styles/index.css` 의 `@import`, 또는
 * 컴포넌트·binding 모듈의 `import "./styles/generated/X.css"` (2026-09-16 부터 모듈 채널은 0 —
 * 컴포넌트 CSS 는 Preview · Publish 번들 index.css 가 싣는다 — 빌더 문서는 ADR-305 로 싣지 않는다). 어느 쪽에도 없는 파일은
 * **아무도 읽지 않는다**. 2026-09-03 전수 조사 (evidence §11) 결과 그런 파일이 27개 (index 66 + 모듈 2 = 68 로드, 미로드 25) 였고 실제 시각 공백은
 * 0 이었다 — 전부 (A) 모듈 import 로 활성 · (B) 수동 CSS 가 같은 class 담당 · (C) 컴포넌트가 catalog
 * rule 을 런타임 인라인으로 소비 · (D) DOM 이 그 class 를 방출하지 않음 · (E) container layout 채널이
 * `props.style` 인라인 (ADR-907 Layer B) 이라 미로드가 오히려 대칭 유지, 중 하나였다.
 *
 * 이 게이트는 그 판정을 **명시 목록**으로 고정한다. 새 생성 파일이 어느 경로에도 없고 목록에도
 * 없으면 FAIL — "생성됐으니 로드되겠지" 를 조용히 지나가지 못하게 한다. 목록에 있는 파일이 다시
 * 로드되면 (예: 누군가 `@import` 추가) 역시 FAIL — E 범주는 로드 자체가 DOM 전용 스타일을 만들어
 * Canvas 와 갈리게 하므로, 로드하려면 판정을 먼저 바꿔야 한다.
 */

const STYLES_DIR = resolve(__dirname, "..");
const GENERATED_DIR = join(STYLES_DIR, "generated");
const REPO_ROOT = resolve(STYLES_DIR, "../../../../..");

/** 로드되지 않는 생성 CSS — 범주별 판정 (evidence §11). */
export const UNLOADED_GENERATED_CSS: Readonly<Record<string, string>> = {
  // B. 수동 CSS 가 같은 `.react-aria-X` 를 담당 (base.css/forms.css 또는 컴포넌트 모듈 import)
  // (FieldError: 3ca03f661 이 index.css 로 로드 — 미로드 목록에서 뺐다.)
  Breadcrumb: "B 수동 — Breadcrumbs.css (Breadcrumbs.tsx import)",
  // C. 컴포넌트가 resolveComponentRule 로 catalog 를 런타임 인라인 소비 (생성 CSS 는 설계상 dead)
  Avatar: "C 런타임 인라인 (Avatar.tsx)",
  StatusLight: "C 런타임 인라인 (StatusLight.tsx — 머리말이 outlier 로 명시)",
  ProgressCircle: "C 런타임 인라인 (ProgressCircle.tsx)",
  // D. DOM 이 `.react-aria-X` 를 방출하지 않음 (RAC self-compose 자식 · 제거된 추상 · 다른 class)
  // ADR-256 Phase 7b: a Meter's parts the same (the Meter sheet's `.bar` · `.value` · `.fill`).
  EventCalendarEvent: "D 일정 자료 노드. 월 격자와 일정 목록이 행을 그린다.",
  MeterTrack: "D 부모 Meter sheet `.bar` 가 상자 (ADR-256 Phase 7b)",
  MeterValue: "D 부모 Meter sheet `.value` 가 상자 (ADR-256 Phase 7b)",
  MeterFill: "D 부모 Meter sheet `.fill` 가 상자 (ADR-256 Phase 7b)",
  // ADR-256 Phase 7a: the parts are elements in RAC's ProgressBar children — the ProgressBar sheet's
  //   `.bar` · `.value` · `.fill` give their boxes (class `bar` · `value` · `fill`, no own class).
  ProgressBarTrack:
    "D 부모 ProgressBar sheet `.bar` 가 상자 (ADR-256 Phase 7a)",
  ProgressBarValue:
    "D 부모 ProgressBar sheet `.value` 가 상자 (ADR-256 Phase 7a)",
  ProgressBarFill:
    "D 부모 ProgressBar sheet `.fill` 가 상자 (ADR-256 Phase 7a)",
  CalendarHeader:
    "D Calendar self-compose — DOM header 는 CalendarCommon.css class",
  AvatarGroup:
    "D renderer 인라인 style, class 미방출 — binding 머리말: 시각 분기 없는 빈 셸",
  CardView:
    "D renderer 인라인 style, class 미방출 — binding 머리말: 빈 셸 (AvatarGroup 동형)",
  Illustration:
    "D Icon glyph 로 그린다 (`domBinding.tsx` `illustration` — class react-aria-Icon) — 크기는 rule iconSize 인라인",
  // E. container layout 채널 = props.style 인라인 (ADR-907 Layer B) — 로드하면 DOM 전용 스타일로 갈린다
  //   Section · Nav 는 2026-09-17 이 판정을 뒤집고 index.css 에 실었다 (archetype `container` —
  //   CSSGenerator ARCHETYPE_BASE_STYLES 주석 · CHANGELOG; 오라클 catalogComponentBox). ADR-223 (2026-09-18)
  //   부터 archetype 미지정 (`"default"`) 도 같은 중립 상자다. Body는 page-root class 계약 복구로
  //   로드 전환했고, 나머지 미로드 3 (AvatarGroup · ButtonGroup · CardView)은 기존 판정을 유지한다.
  ButtonGroup: "E container — DisplayComponents.ts 인라인",
  // F. ADR-238 Phase 2 — 목록 section 층. DOM 은 RAC `<section>` 을 UA block 그대로 두고 section 간격은 생성
  //   `ListBox.css` (ListBox rule 의 `> .react-aria-ListBoxSection:not(:first-child)` — 2026-10-12 수동 CSS 에서 이관,
  //   Canvas 도 같은 값) 가 맡는다 — 생성 base (font-size 등) 를 실으면 이관 전 DOM 과 갈린다 (G5 —
  //   `adr238SectionDom.browser.test.ts`).
  ListBoxSection: "F section 층 — UA block + ListBox rule 간격 (ADR-238)",
  MenuSection: "F section 층 — UA block (ADR-238)",
  GridListSection: "F section 층 — UA block (ADR-238)",
};

function listSources(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "node_modules" || entry === "dist" || entry === "__tests__")
        continue;
      out.push(...listSources(full));
      continue;
    }
    if (/\.(ts|tsx|css)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("generated CSS 로드 인벤토리 (ADR-923 잔여 2)", () => {
  const generated = readdirSync(GENERATED_DIR)
    .filter((f) => f.endsWith(".css"))
    .map((f) => f.slice(0, -4))
    .sort();
  const indexCss = readFileSync(join(STYLES_DIR, "index.css"), "utf-8");
  const indexImported = new Set(
    Array.from(indexCss.matchAll(/generated\/([A-Za-z0-9_-]+)\.css/g)).map(
      (m) => m[1],
    ),
  );
  const moduleSources = [
    join(REPO_ROOT, "packages/shared/src"),
    join(REPO_ROOT, "apps/builder/src"),
    join(REPO_ROOT, "apps/publish/src"),
  ]
    .flatMap((dir) => {
      try {
        return listSources(dir);
      } catch {
        return [];
      }
    })
    .filter((f) => !f.endsWith("/styles/index.css"))
    .map((f) => readFileSync(f, "utf-8"));
  // 실제 import 문만 센다 — 주석 속 언급 (예: resolver 머리말의 `generated/FieldError.css`) 은 로드가 아니다.
  const importStatement = (name: string) =>
    new RegExp(
      `(?:^|\\n)\\s*(?:import|@import)\\s+["'][^"']*generated/${name}\\.css["']`,
    );
  const moduleImported = new Set(
    generated.filter((name) => {
      const re = importStatement(name);
      return moduleSources.some((src) => re.test(src));
    }),
  );

  it("index.css 의 generated import 는 전부 실재하는 파일이다", () => {
    const missing = Array.from(indexImported).filter(
      (name) => !generated.includes(name),
    );
    expect(missing).toEqual([]);
  });

  it("Body CSS는 page-root box 계약을 싣고 inline fallback을 대체한다", () => {
    const bodyCss = readFileSync(join(GENERATED_DIR, "Body.css"), "utf-8");
    expect(indexImported.has("Body")).toBe(true);
    expect(bodyCss).toMatch(/\.react-aria-Body\s*\{[^}]*width:\s*100%/s);
    expect(bodyCss).toMatch(/\.react-aria-Body\s*\{[^}]*overflow:\s*auto/s);
    // 페이지 프레임 높이 fallback 은 base min-height 하나 (2026-09-18 사용자 결정 — 조건부
    //   `[data-body-viewport-fill]` 규칙과 inline 없음)
    expect(bodyCss).toMatch(/\.react-aria-Body\s*\{[^}]*min-height:\s*100%/s);
    expect(bodyCss).not.toContain("data-body-viewport-fill");
  });

  it("모든 생성 파일은 index.css · 모듈 import · 명시 미로드 목록 중 정확히 한 곳에 속한다", () => {
    const unclassified: string[] = [];
    const doubly: string[] = [];
    for (const name of generated) {
      const loaded = indexImported.has(name) || moduleImported.has(name);
      const listed = name in UNLOADED_GENERATED_CSS;
      if (!loaded && !listed) unclassified.push(name);
      if (loaded && listed) doubly.push(name);
    }
    expect(unclassified, "로드 경로도 판정도 없는 생성 파일").toEqual([]);
    expect(
      doubly,
      "미로드 목록에 있는데 로드된 파일 (판정을 먼저 바꿀 것)",
    ).toEqual([]);
  });

  it("미로드 목록의 파일은 실제로 존재한다 (생성기가 더 이상 내지 않으면 목록에서 지운다)", () => {
    const stale = Object.keys(UNLOADED_GENERATED_CSS).filter(
      (name) => !generated.includes(name),
    );
    expect(stale).toEqual([]);
  });

  // 2026-09-24 — DialogTrigger (`3f50bcf6c`, index 로드) 가 집계를 안 고쳐 96/73 으로 어긋나 있던 것도 같이 맞춘다.
  // 2026-10-07 — ADR-255 TooltipTrigger (index 로드, DialogTrigger 와 같은 자리) +1 · +1.
  // 2026-10-09 — ADR-256 Phase 5g Keyboard (index 로드, Kbd 옆) +1 · +1.
  // 2026-10-09 — ADR-256 후속 4 MenuTrigger (index 로드, TooltipTrigger 옆) +1 · +1.
  // 2026-10-09 — FormField · TailSwatch type 삭제 (미로드 2) −2 · 미로드 −2.
  // 2026-10-12 — ADR-256 G5: DialogTrigger · TooltipTrigger · MenuTrigger 는 요소가 없다 (RAC — `display:
  //   contents`, CSS 생성 안 함) −3 · index −3.
  // 2026-10-12 — ADR-258 Phase 2: ColorArea · ColorSlider · ColorWheel · ColorThumb (index 로드 — 옛 수동
  //   sheet 는 builder chrome 전용) +4 · +4.
  // 2026-10-21 — ADR-277: 옛 둘째 표 type 의 생성 sheet 삭제 (표는 Table 하나 — 수동 Table.css) −1 · index −1.
  // 2026-10-30 — ADR-295: 생성기가 내지 않는 옛 파일 삭제 — Image (미로드 E) · Label (skipCSSGeneration, 주석뿐 · index 로드) −2 · index −1 · 미로드 −1.
  // 2026-11-01 — ADR-297 Phase 3g: 상태 블록만 담은 sheet 6 (TagGroup · Tree · Table · GridList · ColorSwatchPicker ·
  //   Row — 수동 sheet 의 selected · focus 를 rule 트리로) +6 · index +6.
  // 2026-11-09 — 새 컴포넌트 sheet 22 (index 로드 — ActionBar · ActionButton · ActionButtonGroup · LabeledValue ·
  //   LinkButton · RangeSlider · SegmentedControl · SegmentedControlItem · SelectBox · SelectBoxGroup · Sheet ·
  //   SheetBackdrop · SheetContent · SideNav · SideNavHeader · SideNavItem · SideNavItemLink · SideNavPanel ·
  //   SideNavSection · Token · TokenField · TokenInput) +22 · index +22, DisclosureGroup → Accordion 개명
  //   (`2f39ffc5d`) ±0, FieldError index 로드 (`3ca03f661`) index +1 · 미로드 −1.
  // 2026-11-18 — S2 정렬 묶음 (미로드 목록은 HEAD 에서도 19 — 집계 20 과 어긋나 있었다 · DisclosureHeader · SliderTrackBar · SliderLabelContainer · SliderFieldInput 등 —
  //   커밋 때 집계를 고치지 않아 HEAD `eed6e7c93` 이 이미 135 ≠ 131 이었다) + ADR-314: CatalogSkeleton (index 로드,
  //   `rule/skeletonLook.ts`) +1 · 옛 Skeleton 생성 sheet 삭제 (rule 이 `skipCSSGeneration` — 생성기가 더 내지 않음,
  //   미로드 B · 수동 `Skeleton.css` 도 삭제, 사용자 결정 4) −1 · 미로드 −1.
  // 2026-11-22 — S2 체크리스트 §4.1 Sheet: SheetOverlay sheet (닫힘 fade 130 — RAC 는 overlay 자신의 애니메이션만
  //   기다린다, 배치는 inline) +1 · index +1.
  // 2026-11-26 — ADR-318 Resizable 분할창 (Group · Panel · Handle, index 로드) +3 · index +3.
  // 2026-11-27 — ADR-322 Cascader · CascaderItem (index 로드) +2 · index +2.
  // 2026-12-17 — ADR-349 Carousel · CarouselTrack · CarouselSlide · OtpInput · ImageCropper (index 로드) +5 · index +5.
  // 2026-12-20 — ADR-345 CalendarGrid 의 루트 선택자 sheet (index 로드) +1 · index +1.
  it("인벤토리 집계 — 생성 160 · index 141 · 모듈 0 · 미로드 19 (Sheet 닫힘 fade 의 SheetOverlay 로드 · 새 컴포넌트 sheet 22 · FieldError 로드 · ADR-297 상태 sheet 6 · IllustratedMessage 로드 · Illustration · Body CSS load 포함 · ADR-238 section 3 · ADR-253 Input · DateInput · CatalogStates · ADR-256 Phase 10 Card 부품 3 → Content · Footer · Toast 로드 · ADR-258 Color 4 · ADR-259 FieldLabel 로드)", () => {
    // (ADR-256 Phase 8e: − DisclosureHeader. 2026-10-12: Toast 로드 — 수동 Toast.css 는 런타임
    //  ToastRegion 안만 담당하고 문서의 Toast 노드는 생성 sheet 가 그린다.)
    // (ADR-259 Phase 3: + FieldLabel — a field's label row, loaded.)
    expect(generated.length).toBe(160); // 12-04: + Gantt (ADR-334) · 11-28: + Timeline · TimelineItem (ADR-323) · + CascaderList (ADR-326) · 11-27: + Cascader · CascaderItem (ADR-322) · 2026-11-24: − Section (컴포넌트 삭제) · 11-26: + Resizable 3 · 11-27: + FilterBar · FilterChip (ADR-320) · + StepList · Step · Stepper · StepPanel (ADR-321) · + Rating (ADR-321 Phase 4)
    expect(indexImported.size).toBe(141);
    expect(
      Array.from(moduleImported)
        .filter((n) => !indexImported.has(n))
        .sort(),
    ).toEqual([]); // 2026-09-16: 모듈 채널 0 — DropZone·FileTrigger 도 index.css 로
    expect(Object.keys(UNLOADED_GENERATED_CSS).length).toBe(19);
  });
});
