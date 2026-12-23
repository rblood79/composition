/** Builder 캔버스의 줌 범위 — 카메라 clamp 와 줌 범위를 훑는 idle 준비 (picture · shader) 가 같이 읽는다. */
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;

export function clampViewportZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}
