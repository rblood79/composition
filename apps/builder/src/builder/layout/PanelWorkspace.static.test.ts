import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Photoshop식 PanelWorkspace 계약", () => {
  const readWorkspace = () =>
    readFile(resolve(__dirname, "PanelWorkspace.tsx"), "utf-8");
  const readStyles = () =>
    readFile(resolve(__dirname, "PanelWorkspace.css"), "utf-8");
  const readSplitter = () =>
    readFile(resolve(__dirname, "PanelSplitter.tsx"), "utf-8");
  const readRuntime = () =>
    readFile(resolve(__dirname, "panelWorkspaceRuntime.ts"), "utf-8");
  const readCanvasStyles = () =>
    readFile(resolve(__dirname, "../styles/layout/canvas.css"), "utf-8");

  it("모든 registry 패널을 하나의 안정된 frame과 Activity 경계로 유지한다", async () => {
    const source = await readWorkspace();

    expect(source).toContain("PanelRegistry.getAllPanels()");
    expect(source).toContain("configs.map((config) => (");
    expect(source).toContain('className="panel-dock-surface"');
    expect(source).toMatch(/<SnapshotPanelFrame\s+[\s\S]*?key=\{config\.id\}/);
    expect(source).toContain("usePanelWorkspaceFrameSnapshot(");
    expect(source).toMatch(
      /<Activity mode=\{mode === "hidden" \? "hidden" : "visible"\}>/,
    );
    // 패널은 props 없이 마운트 — 보임 여부는 Activity 가 맡는다 (PanelProps 는 비어 있다).
    expect(source).toContain("<PanelComponent />");
  });

  it("기존 PanelHeader 제목·action 구조와 rail toggle을 shell이 대체하지 않는다", async () => {
    const [source, styles, canvasStyles] = await Promise.all([
      readWorkspace(),
      readStyles(),
      readCanvasStyles(),
    ]);

    // 닫기는 셸이 아니라 패널의 PanelHeader (`panelId`) 가 맡는다.
    expect(source).not.toMatch(/<PanelComponent[^>]*onClose/);
    expect(source).not.toContain("panel-header:first-child");
    expect(source).not.toContain("panel-title");
    expect(styles).not.toContain(
      ".workspace-panel-content > * > .panel-header:first-child",
    );
    expect(canvasStyles).toContain(
      ".app :where(.panel-workspace) .panel-header",
    );
    expect(styles).toContain(".panel-workspace > .panel-toggle-rail");
  });

  it("모든 활성 패널을 React Aria move로 직접 이동하고 panel-relative snap target을 제공한다", async () => {
    const [source, styles, splitter] = await Promise.all([
      readWorkspace(),
      readStyles(),
      readSplitter(),
    ]);

    expect(source).toContain("useMove({");
    expect(source).toMatch(/<button\s+\{\.\.\.moveProps\}/);
    expect(source).toContain("runtime.updateDrag(config.id, next, pointer)");
    expect(source).toContain(
      "panelDragMovedBeyondSnapThreshold(dragStart, next)",
    );
    expect(source).toContain('dropCandidate?.kind !== "panel-edge"');
    expect(source).toContain("function PanelSnapGuideSlot(");
    expect(source).toContain("function PanelSnapGuide(");
    expect(source).toContain("data-edge={candidate.edge}");
    expect(source).toContain("PANEL_WORKSPACE_GAP / 2");
    expect(source).toContain("const extent = extentEnd - extentStart");
    expect(source).toContain("var(--panel-interaction-line-size) / 2");
    expect(source).not.toContain("SNAP_EDGES.map");
    expect(source).toContain("PANEL_WORKSPACE_SNAP_ZONES.map((zone)");
    expect(source).toContain('className="panel-zone-overlay"');
    expect(styles).toContain(
      "--panel-interaction-line-color: var(--focus-ring)",
    );
    expect(styles).toContain("--panel-interaction-line-size: 2px");
    // 손잡이 선 길이 토큰 — 가로형은 length×size, 세로형은 size×length 로만 정의한다
    expect(styles).toContain("--panel-interaction-line-length: 32px");
    expect(styles).toMatch(
      /\.panel-resize-handle\[data-edge="left"\]::after,[\s\S]*?height: var\(--panel-interaction-line-length\);/,
    );
    expect(styles).toMatch(
      /\.panel-resize-handle\[data-edge="top"\]::after,[\s\S]*?width: var\(--panel-interaction-line-length\);/,
    );
    expect(styles).not.toMatch(
      /\.panel-resize-handle[^{]*::after\s*\{[^}]*\b28px/,
    );
    expect(styles).toMatch(
      /\.panel-snap-target\[data-edge="top"\],[\s\S]*?height: var\(--panel-interaction-line-size\);/,
    );
    expect(styles).toMatch(
      /\.panel-resize-handle\[data-edge="top"\]::after,[\s\S]*?height: var\(--panel-interaction-line-size\);/,
    );
    expect(styles).toMatch(
      /\.panel-snap-target\[data-edge="left"\],[\s\S]*?width: var\(--panel-interaction-line-size\);/,
    );
    expect(styles).toMatch(
      /\.panel-resize-handle\[data-edge="left"\]::after,[\s\S]*?width: var\(--panel-interaction-line-size\);/,
    );
    expect(styles).toMatch(
      /\.panel-snap-target\[data-edge="top"\],[\s\S]*?background: var\(--panel-interaction-line-color\);/,
    );
    expect(styles).toMatch(
      /\.panel-resize-handle::after\s*\{[\s\S]*?background: var\(--panel-interaction-line-color\);/,
    );
    expect(styles).toMatch(
      /\.panel-move-handle\s*\{[\s\S]*?cursor: grab;[\s\S]*?\.panel-move-handle:active\s*\{[\s\S]*?cursor: grabbing;[\s\S]*?\.workspace-panel-frame\[data-dragging="true"\] \.panel-move-handle\s*\{[\s\S]*?cursor: default;/,
    );
    expect(styles).toMatch(/\.panel-snap-target\s*\{[\s\S]*?border-radius: 0;/);
    expect(source).toContain('className="panel-snap-target panel-snap-guide"');
    expect(source).not.toContain("PanelDropZone");
    expect(source).not.toContain("useDrag({");
    expect(source).not.toContain("useDrop({");
    expect(source).not.toContain("querySelectorAll(");
    expect(source).toContain("event.currentTarget.getBoundingClientRect()");
    expect(source.match(/getBoundingClientRect\(/g)).toHaveLength(1);
    expect(source).toContain("<PanelSplitter");
    expect(splitter).toContain("useMove({");
    expect(splitter).toContain("useKeyboard({");
    expect(splitter).toContain('role="separator"');
    expect(splitter).toContain("aria-controls={controls}");
    expect(splitter).toContain("aria-valuemin={minValue}");
    expect(splitter).toContain("aria-valuemax={maxValue}");
  });

  it("캔버스 (children) 와 chrome 층을 래퍼 없이 `.app` 칸에 바로 겹치고, 읽는 곳 없는 속성을 쓰지 않는다", async () => {
    const [source, canvasStyles] = await Promise.all([
      readWorkspace(),
      readCanvasStyles(),
    ]);

    // `main.workspace` 의 상자는 Workspace.css `.workspace` 하나가 갖는다 — `.app main` 이 다시
    // 생기면 grid-area 특이도 (0,1,1) 가 `.app > *` 를 이겨 캔버스가 다른 칸으로 밀려난다
    // (live 실측: main 0×0).
    expect(canvasStyles).not.toMatch(/\.app main\s*\{/);
    // 2026-11-11 — `.panel-workspace-main` 래퍼와 data-layout-version · data-page-layout-*
    // 속성은 이를 읽던 useWorkspaceCanvasSizing 이 삭제된 뒤 남은 것이라 지웠다.
    expect(source).not.toContain("panel-workspace-main");
    expect(source).not.toContain("data-layout-version={snapshot.version}");
    expect(source).not.toContain("applyLayoutVersion");
    expect(source).not.toContain("data-page-layout");
    expect(source).not.toContain("panel-workspace-host");
    // 의미 태그 — 패널 표면은 aside (이름 = workspace.workArea), chrome 층 div 에는 이름이 없다.
    expect(source).toMatch(
      /<aside\s+ref=\{surfaceRef\}\s+className="panel-dock-surface"\s+aria-label=\{t\("workspace\.workArea"\)\}/,
    );
    expect(source).not.toContain('<div className="panel-workspace" aria-label');
  });

  it("overlay 루트는 snapshot 전체를 구독하지 않고 frame·splitter·snap guide 가 각자 leaf 로 구독한다", async () => {
    const source = await readWorkspace();
    const overlayStart = source.indexOf(
      "const PanelWorkspaceOverlay = memo(function PanelWorkspaceOverlay(",
    );
    const overlayEnd = source.indexOf(
      "function HydratedPanelWorkspace(",
      overlayStart,
    );
    expect(overlayStart).toBeGreaterThan(0);
    const overlay = source.slice(overlayStart, overlayEnd);

    // 루트는 작업 영역 크기 두 개만 원시값으로 읽는다 (동작 게이트: PanelWorkspace.renderFanout.test.tsx)
    expect(overlay).not.toContain("usePanelWorkspaceLayoutSnapshot(");
    expect(overlay).not.toContain("usePanelSnapInteractionState(");
    expect(overlay).toContain(
      "() => coordinator.getSnapshot().workspaceRect.width,",
    );
    expect(overlay).toContain(
      "() => coordinator.getSnapshot().workspaceRect.height,",
    );
    // PanelDock 은 version prop 을 받지 않는다 (받으면 flush 마다 render-prop 전체가 재실행)
    expect(source).not.toContain("version={snapshot.version}");
    expect(source).not.toMatch(
      /interface PanelDockProps \{[^}]*version: number/,
    );
    // frame 이 화면과 무관한 layoutVersion 만 바뀐 flush 에 재렌더되지 않도록 값 비교 캐시
    expect(source).toContain(
      "const snapshotFrame = usePanelWorkspaceFrameSnapshot(coordinator, config.id);",
    );
    expect(source).toMatch(
      /const focusRank = usePanelWorkspaceLayoutValue\(coordinator, \(\) =>\s*frameFocusRank\(/,
    );
    expect(source).toContain(
      "zIndex: frameZIndex(focusRank, isActive, isMoving)",
    );
    // cluster splitter · column rail 도 부모는 id 목록 (원시값) 만, geometry 는 leaf 가 읽는다
    expect(source).toContain("function PanelWorkspaceSharedSplitter(");
    expect(source).toContain("function PanelDockRail(");
    expect(source).toMatch(
      /const splitterIds = usePanelWorkspaceLayoutValue\(coordinator, \(\) =>\s*coordinator\s*\.getSnapshot\(\)\s*\.splitters\.map\(\(splitter\) => splitter\.id\)/,
    );
    expect(source).toMatch(
      /const columnKeys = usePanelWorkspaceLayoutValue\(coordinator, \(\) =>\s*panelDockColumns\(/,
    );
    // 유일하게 snapshot 전체를 구독하는 곳은 드래그 중에만 mount 되는 snap guide 뿐
    expect(source.match(/usePanelWorkspaceLayoutSnapshot\(/g)).toHaveLength(1);
  });

  it("드래그 중 손잡이 표시와 커서는 hover 가 아니라 data-resizing 에 묶인다", async () => {
    const styles = await readStyles();
    const splitter = await readSplitter();

    // 손잡이 표시: hover/focus 외에 드래그 상태에서도 유지 — 포인터가 한 프레임 뒤의
    // 10px 영역을 벗어나도 표시가 깜박이지 않는다
    expect(splitter).toContain(
      'data-resizing={isResizing ? "true" : undefined}',
    );
    expect(splitter).toMatch(
      /onMoveStart: \(event\) => \{[\s\S]*?if \(event\.pointerType !== "keyboard"\) setIsResizing\(true\);/,
    );
    expect(splitter).toMatch(/onMoveEnd: \(\) => \{\s*setIsResizing\(false\);/);
    expect(styles).toMatch(
      /\.panel-resize-handle:hover::after,\s*\.panel-resize-handle:focus-visible::after,\s*\.panel-resize-handle\[data-resizing="true"\]::after\s*\{\s*opacity: 1;/,
    );

    // 드래그 막: body 포털, 화면 전체, edge 별 resize 커서
    expect(splitter).toContain('className="panel-resize-shield"');
    expect(splitter).toMatch(/createPortal\([\s\S]*?document\.body,\s*\)/);
    expect(styles).toMatch(
      /\.panel-resize-shield\s*\{[\s\S]*?position: fixed;[\s\S]*?inset: 0;[\s\S]*?cursor: ew-resize;/,
    );
    expect(styles).toMatch(
      /\.panel-resize-shield\[data-edge="top"\],\s*\.panel-resize-shield\[data-edge="bottom"\]\s*\{\s*cursor: ns-resize;/,
    );
  });

  it("drag 자유 좌표는 preview로만 publish하고 valid candidate만 v3 graph에 commit한다", async () => {
    const [source, runtime] = await Promise.all([
      readWorkspace(),
      readRuntime(),
    ]);

    expect(source).toContain("runtime.beginDrag(config.id)");
    expect(source).toContain("runtime.updateDrag(config.id, next, pointer)");
    expect(source).toContain("runtime.endDrag(config.id)");
    expect(source).toContain("if (ended.value.committed)");
    expect(source).not.toContain("runtime.movePanel(config.id, next)");
    expect(runtime).not.toContain("movePanel(panelId, geometry)");
    expect(runtime).toContain("coordinator.queuePreview(panelId, geometry)");
    expect(runtime).toContain("commitPanelWorkspaceDragSession(");
    expect(runtime).not.toContain("projectPanelWorkspaceLayoutV3ToV2(");
    expect(runtime).not.toContain("PanelWorkspaceLayoutV2");
    expect(source).toContain("data-clustered=");
    expect(source).toContain("runtime.cancelDrag()");
    expect(source).toContain(
      'document.addEventListener("keydown", onKeyDown, true)',
    );
    expect(source).toContain('if (event.key !== "Escape") return');
    expect(source).not.toContain("EDGE_DOCK_THRESHOLD");
    expect(source).not.toContain("panel-dock-drop-zone");
    expect(source).not.toContain("ModalOverlay");
  });

  it("코너 한 점이 아니라 panel mode별 전체 edge를 resize handle로 제공한다", async () => {
    const [source, styles] = await Promise.all([readWorkspace(), readStyles()]);

    expect(source).toContain("snapshotFrame?.resizeEdges ?? []");
    expect(source).toContain("<PanelWorkspaceSharedSplitters");
    expect(source).toContain(
      "splitterIds.split(ID_LIST_SEPARATOR).map((splitterId)",
    );
    expect(source).toContain("edge={edge}");
    expect(source).toContain("runtime.resizePanelFromReference(");

    expect(styles).toContain('[data-edge="left"]');
    expect(styles).toContain('[data-edge="right"]');
    expect(styles).toContain('[data-edge="top"]');
    expect(styles).toContain('[data-edge="bottom"]');
    expect(styles).toMatch(
      /\[data-edge="left"\],[\s\S]*?top: var\(--spacing-sm\);[\s\S]*?bottom: var\(--spacing-sm\);/,
    );
    expect(styles).toMatch(
      /\[data-edge="top"\],[\s\S]*?right: var\(--spacing-sm\);[\s\S]*?left: var\(--spacing-sm\);/,
    );
    expect(styles).toMatch(
      /\.panel-cluster-splitter\s*\{[\s\S]*?pointer-events: auto;/,
    );
    expect(styles).not.toContain('data-side="floating"');
  });

  it("cluster resize 중에는 인접 panel까지 transient layout으로 갱신하고 종료 시 한 번만 persist한다", async () => {
    const source = await readWorkspace();

    expect(source).toContain(
      "data-layout-version={snapshotFrame?.layoutVersion}",
    );
    expect(source).not.toContain("previewPanelClusterResize(");
    expect(source).not.toContain("resizePreviewLayout");
    expect(source).not.toContain("localStorage");
  });

  it("Canvas는 viewport 전체를 유지하고 panel chrome만 overlay로 추가한다", async () => {
    const [source, styles] = await Promise.all([readWorkspace(), readStyles()]);

    expect(source).toContain("usePanelWorkspaceLayoutSnapshot(");
    expect(source).toContain("chrome?: ReactNode");
    // chrome 층은 `.panel-workspace` 하나 — 헤더 · 레일 · 표면을 감싸는 dock 래퍼를 다시 두지 않는다.
    expect(source).not.toContain('className="panel-dock"');
    expect(source).not.toContain('className="panel-dock-chrome"');
    expect(source).not.toContain('className="panel-dock-stage"');
    expect(source).not.toContain('"--panel-workspace-inset-left"');
    expect(source).not.toContain('"--panel-workspace-inset-right"');
    expect(source).not.toContain('"--panel-workspace-inset-bottom"');
    expect(source).not.toContain("registerPanelElement");
    expect(source).not.toContain("panel-rail-measure");
    expect(styles).toMatch(
      /\.app\s*\{[\s\S]*?display: grid;[\s\S]*?grid-template-rows: minmax\(0, 1fr\);/,
    );
    expect(styles).toMatch(/\.app > \*\s*\{[\s\S]*?grid-area: 1 \/ 1;/);
    expect(styles).not.toMatch(/\.panel-dock-(chrome|stage)\b/);
    expect(styles).not.toMatch(
      /\.panel-dock-surface\s*\{[^}]*position: absolute;/,
    );
  });

  it("UI 배율 zoom 은 chrome 층 (`.panel-workspace`) 에만 걸고 `.app` (100vh) · 캔버스에는 걸지 않는다", async () => {
    const builderSystem = await readFile(
      resolve(
        __dirname,
        "../../../../../packages/shared/src/components/styles/theme/builder-system.css",
      ),
      "utf-8",
    );

    // `.app` 에 zoom 을 걸면 `height: 100vh` 가 배율만큼 줄거나 (S → 아래 20% 빈 칸) 넘치고,
    // 캔버스는 측정한 (zoom 이 곱해진) 크기에 다시 zoom 이 곱해져 0.8² 로 쪼그라든다 (2026-11-11 live).
    expect(builderSystem).toMatch(
      /\.app > \.panel-workspace\s*\{\s*zoom: calc\(var\(--ui-scale\) \/ 100\);/,
    );
    expect(builderSystem).not.toMatch(/\.app\s*\{[^}]*zoom:/);
  });

  it("공통 placement surface가 4px margin과 모든 frame의 단일 containing block을 소유한다", async () => {
    const [source, styles] = await Promise.all([readWorkspace(), readStyles()]);

    expect(source).not.toContain(
      'className="panel-workspace-placement-surface"',
    );
    // 표면 좌상단이 (0, 0) 이라 origin 은 오른쪽 기준용 폭 하나뿐 — x · y 를 다시 두지 않는다.
    expect(source).not.toMatch(/dockOrigin\.(x|y)\b/);
    expect(source).toMatch(
      /const origin = useMemo<PanelDockOrigin>\(\s*\(\) => \(\{ workspaceWidth: surfaceWidth \}\)/,
    );
    expect(styles).toContain("--panel-workspace-gap: 4px");
    // `.panel-workspace` 가 grid 하나로 헤더 / 좌 레일 · 표면 · 우 레일을 놓는다. 바깥 여백은
    // padding (`.app` 칸을 캔버스와 나눠 쓰므로 margin 이면 칸이 줄어든다).
    expect(styles).toMatch(
      /\.panel-workspace\s*\{[\s\S]*?display: grid;[\s\S]*?grid-template-columns: auto minmax\(0, 1fr\) auto;[\s\S]*?grid-template-rows: auto minmax\(0, 1fr\);[\s\S]*?"header header header"[\s\S]*?"rail-left surface rail-right";[\s\S]*?padding: var\(--panel-workspace-gap\);[\s\S]*?overflow: hidden;/,
    );
    expect(styles).toMatch(
      /\.panel-dock-surface\s*\{[\s\S]*?grid-area: surface;/,
    );
    // 헤더 ↔ 아래 줄 · 레일 ↔ 표면 간격은 gap 하나 — 레일 margin 으로 따로 주지 않는다.
    expect(styles).toMatch(
      /\.panel-workspace\s*\{[\s\S]*?[\s;]gap: var\(--panel-workspace-gap\);/,
    );
    expect(styles).not.toMatch(
      /\.panel-toggle-rail\[data-side="(left|right)"\]\s*\{[^}]*margin/,
    );
    // ef3871266: rail 폭은 내용(toggle group)이 정하고 --panel-toggle-rail-width 는 제거됨 — width 선언 자체가 없어야 한다
    expect(styles).toMatch(
      /\.panel-workspace > \.panel-toggle-rail\s*\{[\s\S]*?z-index: var\(--z-rail\);[\s\S]*?height: 100%;/,
    );
    expect(styles).not.toMatch(
      /\.panel-workspace > \.panel-toggle-rail\s*\{[^}]*?width:/,
    );
    expect(styles).not.toContain("--panel-toggle-rail-width");
    // 레일 폭 = 섬 폭이라 레일이 overflow 를 자르면 섬 그림자 좌우가 잘린다 (2026-11-11).
    expect(styles).not.toMatch(
      /\.panel-workspace > \.panel-toggle-rail\s*\{[^}]*overflow:\s*hidden/,
    );
    expect(styles).toMatch(
      /\.panel-dock-surface\s*\{[\s\S]*?position: relative;[\s\S]*?flex: 1;/,
    );
    expect(styles).toMatch(
      /\.panel-dock-surface\s*\{[\s\S]*?min-width: 0;[\s\S]*?min-height: 0;/,
    );
    expect(styles).not.toContain(".panel-activity-rail");
    expect(styles).not.toContain(".panel-dock-dropper");
  });

  it("G2b 통과 뒤 모든 production frame이 coordinator snapshot만 소비한다", async () => {
    const source = await readWorkspace();

    expect(source).not.toContain("panelLayoutCanary");
    expect(source).toContain("createPanelWorkspaceRuntime(");
    expect(source).toContain("runtime.replaceCommittedLayout(workspaceLayout)");
    expect(source).not.toContain("createPanelWorkspaceRealFrameCanary");
  });

  it("shortcut scope와 DataTable activation이 legacy active array 대신 v3 visibility를 소비한다", async () => {
    const [activeScope, dataTableEditor, visibility] = await Promise.all([
      readFile(resolve(__dirname, "../hooks/useActiveScope.ts"), "utf-8"),
      readFile(
        resolve(
          __dirname,
          "../panels/datatable/stores/dataTableEditorStore.ts",
        ),
        "utf-8",
      ),
      readFile(resolve(__dirname, "panelWorkspaceVisibility.ts"), "utf-8"),
    ]);

    expect(activeScope).toContain("state.panelWorkspaceLayout");
    expect(activeScope).not.toContain("state.panelLayout");
    // ADR-212 UI-8 — 편집기 store 는 layout 을 직접 쓰지 않고 표시 보장 한 경로만 부른다.
    expect(dataTableEditor).toContain("setPanelWorkspacePanelVisibility(");
    expect(dataTableEditor).not.toContain("setPanelWorkspaceLayout(");
    expect(dataTableEditor).not.toContain("activeLeftPanels");
    expect(visibility).toContain('".panel-dock-surface"');
    expect(visibility).toContain("activatePanelWorkspacePanelV4(");
    expect(visibility).not.toContain("visibility: {");
    expect(visibility).not.toContain("panel-workspace-placement-surface");
  });

  // 2026-08-27 code-review #14 — CSS gutter 는 rem(`--spacing-xs`), JS geometry 는
  // px(`PANEL_WORKSPACE_GAP`) 이라 루트 글꼴 크기가 16px 이 아닌 환경에서 패널
  // 사이 간격과 rail/chrome 간격이 서로 다른 폭으로 벌어졌다. 두 값을 한 곳에서
  // 고정한다.
  it("패널 gutter 는 CSS 와 layout 상수가 같은 px 값을 쓴다", async () => {
    const [styles, layout] = await Promise.all([
      readStyles(),
      readFile(resolve(__dirname, "panelWorkspaceLayoutV2.ts"), "utf-8"),
    ]);

    const cssGap = styles.match(/--panel-workspace-gap:\s*([^;]+);/)?.[1];
    const jsGap = layout.match(
      /export const PANEL_WORKSPACE_GAP = (\d+);/,
    )?.[1];

    expect(jsGap).toBeDefined();
    expect(cssGap).toBe(`${jsGap}px`);
  });
});
