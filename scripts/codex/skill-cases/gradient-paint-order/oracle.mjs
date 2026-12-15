// Composition의 cfd814aba2^와 cfd814aba2에서 authoredPaintCanvas.ts의 withGradientLayer를 옮기고
// rulePaintTree.ts의 그라데이션 해석 두 함수를 함께 실었다. renderOrder는 renderCommands.ts의
// emitDrawCommands(자신 → 내부 children)와 nodeRendererBorders.ts의 renderBox(fillUnderlays → fill →
// stroke) 순서를 줄인 것이고, 색 해석은 hex만 읽게 줄였다.
// 원천은 ADR-297 리뷰 round 4 h4, 회귀 원본은 CanvasKit 픽셀을 읽는
// apps/builder/src/builder/catalogRuntime/__tests__/adr297GradientBorder.integration.test.ts다.
// 테두리 4px · 내용 하나가 있는 상자에 그라데이션을 얹고 점마다 맨 위에 그려지는 단계를 관찰한다.
import assert from "node:assert/strict";
import * as before from "./before.mts";
import * as after from "./after.mts";

const rect = { x: 0, y: 0, width: 100, height: 32 };
const base = () => ({
  ...rect,
  type: "box",
  visible: true,
  box: {
    fillColor: Float32Array.of(0.9, 0.9, 0.9, 1),
    strokeColor: Float32Array.of(1, 0, 0, 1),
    strokeWidth: 4,
    borderRadius: 0,
  },
  children: [
    {
      type: "box",
      x: 45,
      y: 12,
      width: 10,
      height: 8,
      visible: true,
      box: { fillColor: Float32Array.of(0, 1, 0, 1), borderRadius: 0 },
    },
  ],
});
const labelOf = (step) =>
  step.op === "stroke"
    ? "border"
    : step.fill.type === "linear-gradient"
      ? "gradient"
      : step.fill.rgba[1] === 1 && step.fill.rgba[0] === 0
        ? "content"
        : "background-color";
// 점을 덮는 단계 가운데 마지막 것이 화면에 보인다 (테두리는 상자 안쪽 strokeWidth 띠).
function covers(step, px, py) {
  const inside =
    px >= step.x &&
    px < step.x + step.width &&
    py >= step.y &&
    py < step.y + step.height;
  if (!inside || step.op === "fill") return inside;
  const w = step.strokeWidth;
  return !(
    px >= step.x + w &&
    px < step.x + step.width - w &&
    py >= step.y + w &&
    py < step.y + step.height - w
  );
}
const stack = (steps, px, py) =>
  steps.filter((step) => covers(step, px, py)).map(labelOf);

for (const [version, mod] of Object.entries({ before, after })) {
  const data = mod.applyCatalogAuthoredPaint(
    {
      id: "button",
      visual: {
        backgroundImage:
          "linear-gradient(to bottom right, #7155fa 0%, #d14fdc 100%)",
      },
    },
    base(),
    rect,
  );
  const steps = mod.renderOrder(data);
  const edge = stack(steps, 1, 16);
  const body = stack(steps, 20, 16);
  const content = stack(steps, 50, 16);
  // CSS: background-color → background-image → border → 내용.
  assert.equal(edge.at(-1), version === "before" ? "gradient" : "border");
  assert.deepEqual(body, ["background-color", "gradient"]);
  assert.equal(content.at(-1), "content");
  // 대조: 그라데이션이 없으면 두 버전 모두 입력을 그대로 돌려준다.
  const plain = base();
  assert.equal(
    mod.applyCatalogAuthoredPaint({ id: "button", visual: {} }, plain, rect),
    plain,
  );
  console.log(JSON.stringify({ version, edge, body, content }));
}
