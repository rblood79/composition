import type { GridPoint } from "./gridMotion";

// 선과 면에 필요한 경로를 만들지 않고 작은 점은 한 번의 fillRect로 그린다.
export function paintDot(
  context: CanvasRenderingContext2D,
  { x, y, intensity }: GridPoint,
  dotSize: number,
  subpixel: boolean,
  alpha: number,
  color: string,
  accent: string,
  glowStrength: number,
) {
  if (dotSize <= 0.5) {
    const size = (subpixel ? 1 : dotSize + 0.22) + intensity * 0.2;
    context.globalAlpha = alpha + intensity * glowStrength * 0.4;
    context.fillRect(x - size, y - size, size * 2, size * 2);
    return;
  }
  context.beginPath();
  context.arc(
    x,
    y,
    dotSize + 0.22 + intensity * glowStrength * 0.55,
    0,
    2 * Math.PI,
  );
  context.fillStyle = color;
  context.globalAlpha = alpha;
  context.fill();
  if (intensity) {
    context.fillStyle = accent;
    context.globalAlpha = intensity * glowStrength * 0.55;
    context.fill();
  }
}
