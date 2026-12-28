var e=`/* Builder System Tokens - composition Builder UI Only
 * These tokens are ONLY for Builder system UI
 * NOT affected by user theme changes in Preview
 * Scoped via [data-context="builder"] on BuilderViewport (ADR-028)
 * Independent dark mode support via [data-builder-theme="dark"] on <html>
 *
 * Naming: S2 + React Aria hybrid pattern
 *   --bg[-variant]       Surface/background
 *   --fg[-variant]       Foreground/text
 *   --border[-state]     Border
 *   --accent[-state]     Accent/highlight
 *   --focus-ring         Focus indicator
 *   --negative/positive/informative/notice  Status colors
 */

@layer builder-system {
  :root {
    /* ==================== UI Scale ==================== */
    --ui-scale: 100;

    /* ==================== Builder-Specific Sizes ==================== */
    --sizes-inspectorWidth: 320px;
    --sidebar-width: 240px;

    /* ===== Control size — 2 티어 정본 (2026-08-30) =====
     * 빌더의 모든 컨트롤 높이는 이 둘 중 하나다. 세 번째 크기를 만들지 않는다.
     *
     *   --control-size     28px  필드 · 탭 · 라벨 액션(.control-button) ·
     *                            목록/트리 행 · 인라인 아이콘 버튼 · action bar 항목
     *   --control-size-lg  32px  chrome island 버튼(rail / viewport / header) ·
     *                            panel-header · section-header 행 · SearchField
     *
     * 두 티어는 같은 공식에서 나온다 — 본문 격자(--text-2xl 24px)에 여백 한 단계를
     * 더한 값이라, 루트 글꼴이 커져도 격자와 함께 움직인다.
     *
     * Why 2-티어인가 (실측 2026-08-30): 이전 이름은 \`--inspector-control-size\` /
     * \`--header-height\` 로 **쓰이는 자리**를 가리켰다. 그래서 chrome island 과 목록 행
     * 아이콘 버튼은 자기 자리를 가리키는 이름이 없다고 보고 크기를 아예 선언하지 않은 채
     * \`padding × 2 + 아이콘\` 파생에 맡겼다 — 같은 \`.iconButton\` 이 자리마다 20 / 24 /
     * 32px 이 됐다. 이름을 **역할(크기 티어)** 로 바꾸면 모든 컨트롤이 소비할 근거가 생긴다.
     *
     * 규칙: 아이콘 전용 정사각 컨트롤은 **크기를 선언한다** — padding 파생 금지.
     * 정본 규칙과 게이트: \`apps/builder/src/builder/styles/modules/builder-control-size.css\`
     */
    --control-size: calc(var(--text-2xl) + var(--spacing));
    --control-size-lg: calc(var(--text-2xl) + var(--spacing-sm));
    /* 필드 팝오버 폭 = 패널 최소 폭 (panelConfigs minWidth). 색 · Fill · 그림자 · 서체 · 아이콘 팝오버가 같이 읽는다 */
    --field-popover-width: 228px;

    /* ===== 겹침 순서 (z-index) — 값이 아니라 층 이름으로 쓴다 =====
     * 큰 값이 파일마다 리터럴로 흩어져 새 층이 끼어들 때 숫자를 서로 맞춰야 했다.
     * 작은 값 (1 ~ 100) 은 한 상자 안 지역 쌓임이라 리터럴로 둔다.
     *   --z-overlay  1000   메뉴 · 액션바 · 툴팁류 · 부팅 오류 (헤더 · 패널 위, 모달 아래)
     *   --z-rail     2100   패널 토글 레일 · 스냅 가이드
     *   --z-header   3000   헤더 칸
     *   --z-toast    9999   Toast · 명령 팔레트 · 부팅 화면
     *   --z-modal   10000   Dialog · 드래그 막 */
    --z-overlay: 1000;
    --z-rail: 2100;
    --z-header: 3000;
    --z-toast: 9999;
    --z-modal: 10000;
    --inspector-label-width: calc(var(--text-2xl) + var(--spacing));

    /* Builder Save Button (using primary blue) */
    --builder-save-pending-pulse: pulse 2s infinite;
  }

  /* UI Scale — chrome 층 (header · 레일 · 패널 표면) 만 키우고 줄인다.
   * \`.app\` 에 걸면 두 가지가 깨진다 (2026-11-11 live): \`.app\` 의 \`height: 100vh\` 에 배율이
   * 곱해져 S 는 아래 20% 가 비고 L 은 넘쳐 잘리며, 캔버스는 zoom 이 곱해진 측정 크기를 다시
   * zoom 안에서 써서 0.8² · 1.2² 로 어긋난다. 캔버스 배율은 캔버스 zoom 컨트롤의 몫이다.
   * \`.panel-workspace\` 는 \`.app\` 칸에 stretch 되는 grid item 이라 배율과 무관하게 칸을 채운다.
   * 게이트: layout/PanelWorkspace.static.test.ts */
  .app > .panel-workspace {
    zoom: calc(var(--ui-scale) / 100);
  }

  /* ==================== Builder UI Scope Override (ADR-028) ==================== */
  /* [data-context="builder"] 단일 선택자로 모든 Builder UI 영역을 커버.
   * Preview iframe은 별도 document이므로 자동 격리.
   * Portal fallback: RAC overlay(Popover/Modal/Tooltip)는 \`body\` 밑으로 portal 되어
   * builder subtree 밖으로 나간다. 구 fallback(\`body > .react-aria-Popover\`)은 두 전제가
   * 모두 깨져 실매칭 0건이었다 — RAC 가 style 만 있는 wrapper \`<div>\` 로 한 겹 감싸 직계
   * 자식이 아니고, \`className\` 을 주면 기본 클래스도 사라진다 (실측: 문서 전체
   * \`.react-aria-Popover\` 0건). RAC 1.18 에는 \`UNSTABLE_PortalProvider\` 가 없어 portal
   * 대상을 옮길 수도 없다. 그래서 **구조**로 잡는다 — 빌더 문서에서 \`#root\` 밖 body 자식은
   * portal 산물뿐이다. \`[data-builder-theme]\` 게이트는 "빌더가 mount 중" 을 뜻한다
   * (BuilderCore 가 unmount 시 제거 — dashboard/auth 라우트로 새지 않게 하는 조건).
   *
   * Light: Tailwind gray (쿨 블루 언더톤)
   * Dark: Tailwind zinc (웜 다크, Apple HIG 기반)
   *
   * Elevation (Light): bg(gray-100) → raised(gray-100) → overlay(white) → inset(gray-50)
   * Elevation (Dark):  bg(zinc-900) → raised(zinc-850) → overlay(zinc-800) → inset(zinc-900) */
  [data-context="builder"],
  [data-builder-theme] body:not([data-preview="true"]) > :not(#root) {
    /* ===== Surface (Light) ===== */
    --bg: var(--color-neutral-200);
    /* 캔버스 바깥 (Spectrum Hub background layers 의 pasteboard) — 위에 컴포넌트를 직접 올리지 않고,
       떠 있는 표면 (\`--chrome-surface\`) 과 문서만 놓인다. dark 는 가장 어두운 단이다. */
    --bg-pasteboard: var(--color-neutral-200);
    --bg-raised: var(--color-gray-50);
    --bg-overlay: var(--color-white);
    /* 폼 상자 · 선택 · hover 의 중립 면 — 검정 5% (사용자 결정 2026-11-11: gray-200 은 진하고 gray-100 은
       연했다). 반투명이라 흰 표면 위 #f2f2f2, gray-50 면 위에서는 한 단 어둡게 같은 대비로 읽힌다.
       dark 는 그대로 (zinc-700). */
    --bg-muted: rgb(0 0 0 / 0.05);
    --bg-emphasis: var(--color-gray-300);
    --bg-inset: var(--color-gray-50);

    /* ===== Foreground (Light) ===== */
    --fg: var(--color-gray-800);
    --fg-base: var(--color-gray-800);
    --fg-emphasis: var(--color-gray-900);
    /* 보조 글자는 놓이는 면 전부에서 4.5:1 — gray-500 은 \`--bg-muted\` 위 3.91 · 캔버스 바깥 위 3.84 였다 */
    --fg-muted: var(--color-gray-600);
    --fg-disabled: var(--color-gray-400);
    --fg-on-accent: var(--color-white);

    /* ===== Border (Light) ===== */
    --border: var(--color-gray-200);
    --border-hover: var(--color-gray-300);
    --border-pressed: var(--color-gray-300);
    --border-disabled: var(--color-gray-100);

    /* ===== Accent (Light) ===== */
    --accent: var(--color-gray-700);
    --accent-pressed: var(--color-gray-600);
    --accent-subtle: rgba(107, 114, 128, 0.15);

    /* ===== Focus (ADR-061) ===== */
    /* focus 표시는 인접 면 대비 3:1 (Hub grays — active non-text). blue-400 은 패널 위 2.52 · 캔버스
       바깥 위 2.09 였다. blue-600 = 흰 면 5.2 · 캔버스 바깥 4.0. */
    --focus-ring: var(--color-blue-600);
    /* 같은 파랑의 "강조" 단계 — 면(테두리·채움)이 아니라 **글리프**에 쓴다 (Figma 도
       \`border-selected\` 와 \`text-brand\` 를 다른 단계로 나눈다). light 는 더 어둡게. */
    --focus-ring-strong: var(--color-blue-700);
    /* 입력 칸 focus 의 바깥 번짐 (Data 표 · 편집기) — --focus-ring 을 따라 dark 에서도 바뀐다 */
    --focus-ring-halo: color-mix(in srgb, var(--focus-ring) 25%, transparent);
    /* 캔버스 선택 색 — focus 표시와 다른 역할이다 (Hub attention hierarchy: 파랑 하나가 focus · 선택 ·
       강조를 겸하면 서로 경쟁한다). Skia 선택 테두리와 같은 파랑이라 focus 대비 조정을 따라가지 않는다.
       패널의 선택 표시는 파랑이 아니라 무채 (\`--accent\` · \`--bg-muted\`) 로 그린다. */
    --canvas-selection: var(--color-blue-400);
    --canvas-selection-strong: var(--color-blue-500);
    --focus-ring-width: 2px;
    --focus-ring-offset: 2px;
    --focus-ring-inset-offset: -2px;

    /* ===== Status (Light) ===== */
    --negative: var(--color-red-500);
    /* subtle negative 배경 위 텍스트 — \`--fg-on-notice\` 와 같은 규약.
     * 빌더 라우트는 \`data-builder-theme\` 만 세우므로 semantic-palette.css 의
     * \`--negative-strong\`([data-theme] 게이트) 이 dark 에서 뒤집히지 않는다.
     * 그 이름을 여기서 덮으면 같은 토큰을 읽는 shared 컴포넌트(Table/ListBox/
     * ActionList/EventSection/CollectionErrorState)까지 함께 바뀌므로,
     * 빌더 chrome 전용 이름으로 둔다. */
    --fg-on-negative: var(--color-red-700);
    /* 팔레트의 \`--negative-subtle\` (semantic-palette.css) 은 dark 가 \`[data-theme]\` 게이트라 빌더에서 뒤집히지 않는다 */
    --negative-subtle: var(--color-red-50);
    --informative: var(--color-blue-500);
    --notice: var(--color-orange-500);
    --notice-subtle: var(--color-orange-50);
    --fg-on-notice: var(--color-orange-700);
    --positive: var(--color-green-500);
    --positive-subtle: var(--color-green-50);
    --fg-on-positive: var(--color-green-700);

    /* ===== Toast (Light) — S2 \`Toast\` (사용자 2026-11-11 「builder 의 toast 를 S2 형태로」) =====
     * variant 면은 S2 테마의 semantic 값 (Preview \`semantic-palette.css\` 와 같은 수 — Tailwind 사다리에
     * 같은 단이 없다) · 흰 글자 · 펼친 목록의 밝은 버튼 (S2 \`controls\` 의 \`colorScheme: light\`). */
    --toast-neutral-background: #505050;
    --toast-info-background: #3b63fb;
    --toast-positive-background: #05834e;
    --toast-negative-background: #d73220;
    --toast-fg: var(--color-white);
    --toast-wash: rgb(255 255 255 / 0.1);
    --toast-backdrop: rgb(0 0 0 / 0.44);
    --toast-control-background: var(--color-white);
    --toast-control-background-hover: #e9e9e9;
    --toast-control-fg: var(--color-black);

    /* ===== Editing Semantics 마커 (ADR-112) =====
     * origin(원본) / instance(인스턴스) 역할 배지·dot 색.
     * Pencil 의 component 마커(origin=magenta / instance=violet) 와 시각을
     * 맞춘 고정값이라 팔레트 토큰 파생이 아니며, dark mode 에서도 재정의하지
     * 않는다 — 두 도구를 오가는 사용자에게 같은 색이어야 같은 의미로 읽힌다. */
    --editing-semantics-origin: #d480ff;
    --editing-semantics-instance: #9580ff;

    /* ===== Chrome island (2026-08-30) =====
     * 캔버스 위에 떠 있는 빌더 chrome 표면의 정본. 소비처는 좌/우 panel toggle
     * rail · header viewport controls · header action group · contextual action
     * bar · workspace panel frame 다섯이고, 전부 같은 디자인 요소로 읽혀야 한다.
     *
     * Why: 다섯이 각자 손으로 값을 썼다 — 표면색 3종(--bg-raised / --bg-muted /
     * --bg-overlay), 테두리 3종(없음 / --border / --border-pressed + placed 상태의
     * outline 이중 링), padding 은 토큰과 4px 하드코드가 섞였다. 같은 요소가 위치마다
     * 다르게 보였다.
     *
     * 확정 어법: **테두리 없음, 분리는 그림자로만**. 캔버스 바깥 (--bg-pasteboard) 위에
     * 표면 하나가 뜬다. 이 값 밖의 표면색/테두리를 chrome 에 새로 도입하지 않는다.
     *
     * Spectrum Hub background layers 적용 (2026-11-10): 이 표면이 Hub 의 **elevated** 다 —
     * editing context 에서 canvas 위에 뜨는 toolbar · panel · popover. 그래서 팝오버 · 메뉴 ·
     * tooltip · Toast · Dialog 도 같은 토큰을 읽고, 그림자는 Hub 의 elevated 단 (--shadow-md)
     * 하나다. 가장 진한 단 (--shadow-lg) 은 Hub 에서 끌고 있는 대상의 것이라 놓여 있는 표면에
     * 쓰지 않는다. dark 에서는 Hub 규칙대로 테두리 선을 더한다 — 크기가 바뀌지 않게 그림자의
     * 1px 고리로 그린다 (--chrome-border 는 두 모드 모두 0).
     *
     * 값이 아니라 이름을 소비할 것: 소비처는 --bg-raised / --shadow-sm 을 직접
     * 쓰지 말고 아래 이름을 읽는다. 그래야 다음 조정이 이 블록 한 곳에서 끝난다. */
    /* 모서리 단 = Hub rounding (2026-11-10): small 4 (\`--radius-sm\` — in-field 버튼 · 격자 칸) ·
       medium 8 (\`--radius-md\` — 컨트롤 · 목록 행 · 메뉴 항목) · large 10 (\`--radius-lg\` — 패널 · Toast) ·
       extra-large 16 (\`--radius-2xl\` — Dialog). 공유 토큰 (shared-tokens.css — md 6 · lg 8) 을 빌더
       범위에서만 다시 준다 — 사용자 문서는 이 값을 읽지 않는다. */
    --radius-md: 0.5rem;
    --radius-lg: 0.625rem;

    /* light = 가장 밝은 단 (Hub elevated gray-25). \`--bg-raised\` (gray-50) 는 그 안의 한 단 낮은 면
       (section 머리글 · 읽기 전용 칸) 이라 값을 나눈다. dark 는 \`--bg-raised\` 가 곧 elevated 단이다. */
    --chrome-surface: var(--color-white);
    --chrome-border: 0;
    --chrome-radius: var(--radius-lg);
    --chrome-radius-dialog: var(--radius-2xl);
    /* 팝오버 · toolbar 모서리 = 안쪽 모서리 + 여백 (8 + 4 = 12). 첫 · 끝 항목 (toolbar 는 양끝 버튼) 이
       모서리에 바로 붙어 hover · 선택 때 채워지므로 두 곡선이 같은 중심을 갖게 한다 (사용자 결정
       2026-11-10). Hub 단에 없는 값이라 숫자가 아니라 식으로 둔다 — 안쪽 모서리나 여백을 바꾸면 따라온다. */
    --chrome-radius-popover: calc(var(--radius-md) + var(--chrome-padding));
    --chrome-radius-toolbar: calc(var(--radius-md) + var(--chrome-padding));
    --chrome-padding: var(--spacing-xs);
    --chrome-gap: var(--spacing-xs);
    --chrome-shadow: var(--shadow-md);
    /* Dialog 뒤 가림막 */
    --chrome-scrim: rgb(0 0 0 / 0.38);
  }

  /* portal 로 나간 overlay 의 글자 크기 기준.
   *
   * 빌더는 root 에 base font-size 를 두지 않고 컨트롤마다 정하는데, portal 로 나간
   * 목록(ListBoxItem/MenuItem)은 그 어떤 규칙도 못 받아 브라우저 기본 16px 로
   * 떨어진다 — 패널보다 커서 드롭다운만 튄다.
   *
   * 기준은 \`--text-xs\` 다. 빌더 크롬의 렌더 텍스트는 12px 이 표준이고 (인스펙터
   * 전수 실측: 12px 28개 / 10px 6개 / **14px 0개**), 컨텍스트·header·줌 메뉴가
   * 명시하는 값과도 같다. 컨트롤 **엘리먼트**의 font-size(예: Select button 14px)를
   * 기준으로 삼으면 안 된다 — 그건 직접 텍스트가 없는 상자이고, 실제로 보이는 값은
   * 자식 \`.react-aria-SelectValue\` 의 12px 이다.
   *
   * \`[data-context="builder"]\` 쪽에는 붙이지 않는다 — 그건 빌더 트리 전체라
   * 지금 16px 을 상속받는 in-panel 요소까지 한꺼번에 줄어든다. */
  [data-builder-theme] body:not([data-preview="true"]) > :not(#root) {
    font-size: var(--text-xs);
  }

  /* ==================== Builder Dark Mode (ADR-028) ==================== */
  /* Elevation (Dark): bg(zinc-900) → raised(zinc-850) → overlay(zinc-800) → inset(zinc-900) */
  [data-builder-theme="dark"] [data-context="builder"],
  [data-builder-theme="dark"] body:not([data-preview="true"]) > :not(#root) {
    /* ===== Surface (Dark) ===== */
    --bg: var(--color-zinc-900);
    --bg-pasteboard: var(--color-zinc-950);
    --bg-raised: var(--color-zinc-850);
    --bg-overlay: var(--color-zinc-800);
    --bg-muted: var(--color-zinc-700);
    --bg-emphasis: var(--color-zinc-600);
    --bg-inset: var(--color-zinc-900);

    /* ===== Foreground (Dark) ===== */
    --fg: var(--color-zinc-100);
    --fg-base: var(--color-zinc-100);
    --fg-emphasis: var(--color-white);
    --fg-muted: var(--color-zinc-300);
    --fg-disabled: var(--color-zinc-500);
    --fg-on-accent: var(--color-zinc-900);

    /* ===== Border (Dark) ===== */
    --border: var(--color-zinc-700);
    --border-hover: var(--color-zinc-600);
    --border-pressed: var(--color-zinc-600);
    --border-disabled: var(--color-zinc-800);

    /* ===== Accent (Dark) ===== */
    --accent: var(--color-zinc-200);
    --accent-pressed: var(--color-zinc-100);
    --accent-subtle: rgba(161, 161, 170, 0.2);

    /* ===== Focus ===== */
    --focus-ring: var(--color-blue-400);
    /* dark 는 반대로 — 어두운 배경에서는 더 **밝은** 단계라야 대비가 산다 */
    --focus-ring-strong: var(--color-blue-300);

    /* ===== Status (Dark) ===== */
    --negative: var(--color-red-400);
    --fg-on-negative: var(--color-red-200);
    --negative-subtle: rgba(248, 113, 113, 0.15);
    --informative: var(--color-blue-400);
    --notice: var(--color-orange-400);
    --notice-subtle: rgba(251, 106, 34, 0.15);
    --fg-on-notice: var(--color-orange-200);
    --positive: var(--color-green-400);
    --positive-subtle: rgba(34, 197, 94, 0.15);
    --fg-on-positive: var(--color-green-200);

    /* ===== Toast (Dark) — S2 dark 의 status 면 (neutral 은 light 와 같다) ===== */
    --toast-info-background: #5681ff;
    --toast-positive-background: #099d59;
    --toast-negative-background: #fc432e;

    /* ===== Chrome island (Dark) — 떠 있는 표면에 테두리 선 (Hub drop shadow: dark theme) ===== */
    --chrome-surface: var(--bg-raised);
    --chrome-shadow: 0 0 0 1px var(--border), var(--shadow-md);

    --canvas-selection-strong: var(--color-blue-300);
  }

  /* ==================== Accessibility: High Contrast Mode ==================== */
  @media (forced-colors: active) {
    :root {
      --builder-header-bg: Canvas;
      --builder-header-text: CanvasText;
      --builder-sidebar-bg: Canvas;
      --builder-inspector-bg: Canvas;
      --builder-canvas-bg: Canvas;
      --builder-border: CanvasText;
      --builder-error-bg: Mark;
      --builder-error-text: MarkText;
      --builder-button-bg: ButtonFace;
      --builder-button-text: ButtonText;
      --builder-button-border: ButtonBorder;
      --builder-focus-ring: Highlight;
    }
  }
}
`;export{e as default};