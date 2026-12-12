/**
 * 바 위층 (`.panel-workspace`, z-index 40) 의 보이는 표면 사각형 — 떠 있는 패널 · 헤더 ·
 * 레일 버튼. 바가 이들 밑에 깔리면 보이지도 눌리지도 않는다.
 *
 * 측정 (getBoundingClientRect) 은 강제 layout 이라 카메라 프레임마다 부르지 않는다 —
 * 호출부가 값을 캐시하고, 패널 배치가 바뀔 때만 (`observeActionBarObstacles`) 다시 잰다.
 */
import type { Rect } from "./actionBarPlacement";

const FRAME = ".panel-workspace .workspace-panel-frame";
const OBSTACLE_SELECTORS = [
  // 숨긴 패널은 display:none 이라 0 크기로 걸러진다
  FRAME,
  // 헤더는 pointer-events:none 인 전폭 띠지만 줄 전체를 한 덩어리로 비운다
  ".panel-workspace > .header",
  // 레일 자체는 전높이 투명 칸이다 — 눌리는 것은 안쪽 버튼 묶음
  ".panel-workspace > .panel-toggle-rail > *",
].join(", ");

export function measureActionBarObstacles(overlay: Element): Rect[] {
  const origin = overlay.getBoundingClientRect();
  const out: Rect[] = [];
  for (const el of document.querySelectorAll(OBSTACLE_SELECTORS)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    out.push({
      x: r.left - origin.left,
      y: r.top - origin.top,
      width: r.width,
      height: r.height,
    });
  }
  return out;
}

/**
 * 패널이 열리고 닫히고 옮겨지고 크기가 바뀔 때 `onChange` 를 한 프레임에 한 번 부른다.
 * 패널 안쪽 내용의 style 변화는 걸러낸다 (frame 자신의 속성만 본다).
 */
export function observeActionBarObstacles(onChange: () => void): () => void {
  const root = document.querySelector(".panel-workspace");
  if (!root || typeof MutationObserver === "undefined") return () => {};
  let raf = 0;
  const schedule = (): void => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      onChange();
    });
  };
  // frame 자신의 위치 · 크기 · 숨김 (style · data-mode) 만 본다. 패널 안쪽 DOM · style 변화는
  // 장애물과 무관한데 훨씬 잦으니 subtree 의 걸러낸 속성만 받고 childList 는 surface 직계로 한정한다.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      if (
        record.type === "childList" ||
        (target instanceof Element && target.matches(FRAME))
      ) {
        schedule();
        return;
      }
    }
  });
  observer.observe(root, {
    subtree: true,
    attributes: true,
    attributeFilter: ["style", "data-mode", "data-dragging"],
  });
  const surface = root.querySelector(":scope > .panel-dock-surface");
  if (surface) observer.observe(surface, { childList: true });
  return () => {
    observer.disconnect();
    if (raf) cancelAnimationFrame(raf);
  };
}
