// Composition의 3ba137b1a^와 3ba137b1a에서 FieldError 상태 전파가 지나는 경로
// (propagationEngine · propagationRegistry · inspectorActions · elementUpdate · PropertiesPanel)를
// 한 자식 기준으로 이어 붙인 발췌다. 2026-12-01 비교에 쓴 입력을 그대로 옮겼다.
// 부모 변경 하나를 보내고 저장소에 쓰이는 자식 props를 관찰한다.
import assert from "node:assert/strict";
import { updateField as before } from "./before.mjs";
import { updateField as after } from "./after.mjs";

const style = {
  display: "none",
  color: "red",
  fontSize: 13,
  backgroundColor: "navy",
  backgroundImage: "url(test)",
  backgroundSize: "cover",
};
const fill = ["backgroundColor", "backgroundImage", "backgroundSize"];

for (const [version, updateField] of Object.entries({ before, after })) {
  const run = (changes) =>
    updateField(
      { id: "p", type: "TextField", props: {} },
      {
        id: "c",
        type: "FieldError",
        props: structuredClone({ children: "", style }),
      },
      changes,
    );
  const invalid = run({ isInvalid: true, errorMessage: "invalid" });
  const messageOnly = run({ errorMessage: "invalid" });
  assert.equal(invalid.children, "invalid");
  assert.equal(invalid.style.display, "block");
  assert.equal(invalid.style.color, "red");
  assert.equal(invalid.style.fontSize, 13);
  // 문구만 바꾸는 변경은 두 버전 모두 style을 건드리지 않는다 (대조 입력).
  assert.deepEqual(messageOnly.style, style);
  const kept = fill.filter((key) => invalid.style[key] === style[key]);
  assert.deepEqual(kept, version === "before" ? [] : fill);
  console.log(
    JSON.stringify({ version, keptFill: kept, style: invalid.style }),
  );
}
