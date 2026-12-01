// Composition의 a68f415eb^와 a68f415eb에서 useAgentLoop의 요청 등록·소유권 해제 경로를 축약했다.
// 회귀 원본은 apps/builder/src/builder/panels/ai/hooks/useAgentLoop.test.ts의 "Stop 뒤 재전송"이다.
// 과거 스트림과 새 스트림의 종료 시점을 각각 제어하고 등록된 사용자 메시지를 관찰한다.
import assert from "node:assert/strict";
import { createPanel as before } from "./before.mjs";
import { createPanel as after } from "./after.mjs";

for (const [version, createPanel] of Object.entries({ before, after })) {
  const messages = [];
  const pending = new Map();
  const panel = createPanel(
    (name) => new Promise((resolve) => pending.set(name, resolve)),
    (name) => messages.push(name),
  );
  const first = panel.submit("A");
  await panel.submit("중복");
  assert.deepEqual(messages, ["A"]);
  panel.stop();
  const second = panel.submit("B");
  const afterStop = [...messages];
  assert.deepEqual(afterStop, version === "before" ? ["A"] : ["A", "B"]);
  pending.get("A")();
  await first;
  if (version === "after") {
    await panel.submit("B가 활성인 동안의 중복");
    assert.deepEqual(messages, afterStop);
    pending.get("B")();
  }
  await second;
  const last = panel.submit("C");
  pending.get("C")();
  await last;
  assert.deepEqual(messages, [...afterStop, "C"]);
  console.log(JSON.stringify({ version, afterStop, final: messages }));
}
