// Composition의 f3a789bc97^와 f3a789bc97에서 executeCollectionEndpoint.ts의 loadCollectionEndpoint가
// 응답 본문을 읽는 부분(cursorPath 읽기부터 반환까지)을 주석만 지워 옮겼다.
// 원천은 ADR-342 리뷰 round 3 h9다. 번호 쪽 endpoint에 응답 하나를 주고 반환된 cursor를 관찰한다.
import assert from "node:assert/strict";
import { readLoadedPage as before } from "./before.mts";
import { readLoadedPage as after } from "./after.mts";

const response = { headers: { get: () => null } };
const rows = (count) => Array.from({ length: count }, (_, id) => ({ id }));
const spring = {
  responseMapping: {
    dataPath: "content",
    totalPath: "totalElements",
    lastPath: "last",
    hasNextPath: "hasNext",
  },
  querySerialization: { kind: "suffix", pageSize: 20, pageBase: 0 },
};
const plain = {
  responseMapping: { dataPath: "content" },
  querySerialization: { kind: "suffix", pageSize: 20 },
};

for (const [version, readLoadedPage] of Object.entries({ before, after })) {
  const cursorOf = (endpoint, body, cursor) =>
    readLoadedPage(endpoint, response, body, cursor).cursor;
  // 요청 크기보다 짧은 쪽인데 서버는 다음 쪽이 있다고 말한다.
  const short = cursorOf(spring, {
    content: rows(1),
    last: false,
    hasNext: true,
    totalElements: 3,
  });
  assert.equal(short, version === "before" ? undefined : "1");
  // 대조: 두 버전이 같은 답을 내는 입력.
  const controls = {
    lastFull: cursorOf(spring, { content: rows(20), last: true }),
    noNextFull: cursorOf(spring, { content: rows(20), hasNext: false }),
    saidNextFull: cursorOf(spring, { content: rows(20), last: false }, "3"),
    silentFull: cursorOf(plain, { content: rows(20) }),
    silentShort: cursorOf(plain, { content: rows(7) }),
    cursorPath: cursorOf(
      { responseMapping: { dataPath: "content", cursorPath: "next" } },
      { content: rows(2), next: "abc" },
    ),
  };
  assert.deepEqual(controls, {
    lastFull: undefined,
    noNextFull: undefined,
    saidNextFull: "4",
    silentFull: "2",
    silentShort: undefined,
    cursorPath: "abc",
  });
  console.log(JSON.stringify({ version, short: short ?? null, controls }));
}
