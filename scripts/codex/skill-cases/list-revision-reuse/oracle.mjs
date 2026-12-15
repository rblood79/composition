// Composition의 843b5146b^와 843b5146b에서 CollectionStore(accept · dropList · listRevision)와
// CatalogPreviewSession(showLoaded · shownRows · shownCache)의 조회 응답 경로를 축약했다.
// 원천은 ADR-325 리뷰 round 3 h9, 회귀 원본은 apps/builder/src/preview/catalog/__tests__/asyncList.test.tsx의
// "the same search again shows the server's rows of now (a → b → a)"이다.
// 검색 K → P 뒤 서버 값이 바뀐 상태에서 K를 다시 받고 화면에 나가는 이름을 관찰한다.
import assert from "node:assert/strict";
import { PreviewSession as Before } from "./before.mts";
import { PreviewSession as After } from "./after.mts";

for (const [version, PreviewSession] of Object.entries({
  before: Before,
  after: After,
})) {
  const server = [
    { id: "1", name: "Kim" },
    { id: "2", name: "Park" },
  ];
  const session = new PreviewSession((row) => String(row.id));
  const search = (text) => {
    session.showLoaded("users", {
      requestKey: `/users?q=${text}`,
      items: server
        .filter((row) => row.name.startsWith(text))
        .map((row) => ({ ...row })),
    });
    return session.collectionItems("users").map((row) => row.name);
  };
  const first = search("K");
  const other = search("P");
  server[0].name = "Kim Lee";
  const again = search("K");
  assert.deepEqual(first, ["Kim"]);
  assert.deepEqual(other, ["Park"]);
  assert.deepEqual(again, version === "before" ? ["Kim"] : ["Kim Lee"]);

  // 대조: 목록을 떠나지 않고 같은 요청을 다시 받으면 두 버전 모두 새 값을 보인다.
  const held = new PreviewSession((row) => String(row.id));
  const reload = (name) => {
    held.showLoaded("users", {
      requestKey: "/users?q=K",
      items: [{ id: "1", name }],
    });
    return held.collectionItems("users").map((row) => row.name);
  };
  assert.deepEqual(reload("Kim"), ["Kim"]);
  assert.deepEqual(reload("Kim Lee"), ["Kim Lee"]);
  // 대조: 같은 목록을 다시 읽으면 기억한 배열을 그대로 준다.
  assert.equal(held.collectionItems("users"), held.collectionItems("users"));
  console.log(JSON.stringify({ version, first, other, again }));
}
