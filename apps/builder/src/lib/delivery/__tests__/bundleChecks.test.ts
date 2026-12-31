/** ADR-356 §7 · G4 — every item of the pre-export check has a document that raises it, and one that does not. */
import { describe, expect, it } from "vitest";
import { checkBundle, type BundleCheckInput } from "../bundleChecks";
import { contentOf, endpoint, node, row, server } from "./deliveryFixture";

const SECRET = "MOCK-9f3k";
const VAULT = "{{secret.TOKEN}}";
type Entries = Parameters<typeof contentOf>[0];

const check = (
  entries: Entries,
  own: Partial<BundleCheckInput> = {},
  project?: Record<string, unknown>,
) =>
  checkBundle({
    content: contentOf(entries, project),
    missingAssets: new Set(),
    outsideFonts: [],
    unsetRules: 0,
    ...own,
  });
const labels = (
  groups: { id: string; items: { label: string }[] }[],
  id: string,
) => groups.find((group) => group.id === id)?.items.map(({ label }) => label);

describe("막음", () => {
  it.each([
    ["header", { headers: [row("Authorization", `Bearer ${SECRET}`)] }],
    ["header (꺼 둔 행)", { headers: [row("X-Auth-Token", SECRET, false)] }],
    ["query", { queryParams: [row("token", SECRET)] }],
    ["경로의 query", { path: `/orders?token=${SECRET}` }],
    [
      "JSON 본문",
      { bodyType: "json", bodyTemplate: `{"a":{"password":"${SECRET}"}}` },
    ],
    [
      "쓰지 않는 본문",
      { bodyType: "none", bodyTemplate: `client_secret=${SECRET}&a=1` },
    ],
    ["서버 설정", { serverConfig: { token: SECRET } }],
    ["본문 전체", { bodyType: "json", bodyTemplate: `Bearer ${SECRET}` }],
  ])("글자로 적힌 인증 값 — %s", (_name, own) => {
    const checks = check({ s: server(), e: endpoint(own) });
    const found = checks.blocked.find(({ id }) => id === "credential");
    expect(found?.items[0]).toMatchObject({
      label: expect.stringMatching(/^Orders/),
      target: { kind: "endpoint", id: "e" },
    });
    // 어느 항목에도 값은 없다
    expect(JSON.stringify(checks)).not.toContain(SECRET);
  });

  it("비밀 값 참조로 둔 인증 값은 막지 않고 알린다", () => {
    const checks = check({
      s: server(),
      e: endpoint({
        headers: [row("Authorization", `Bearer ${VAULT}`)],
        queryParams: [row("api_key", VAULT)],
      }),
    });
    expect(checks.blocked).toEqual([]);
    expect(labels(checks.notices, "vault")).toEqual(["Orders"]);
    expect(labels(checks.notices, "plain")).toBeUndefined();
  });

  it("규칙의 API 호출 본문 — toast 의 버튼에 든 것도 본다", () => {
    const call = (body: string) => ({
      opcode: "callEndpoint",
      endpointId: "e",
      body,
    });
    const checks = check({
      s: server(),
      e: endpoint(),
      r: {
        kind: "interaction",
        actions: [
          {
            opcode: "toast",
            message: "m",
            onAction: [call(`{"password":"${SECRET}"}`)],
          },
        ],
      },
      r2: { kind: "interaction", actions: [call(`{"a":"${VAULT}"}`)] },
      r3: { kind: "interaction", actions: [call("!event.formData")] },
    });
    expect(labels(checks.blocked, "credential")).toEqual(["Orders · password"]);
    expect(labels(checks.blocked, "vaultBody")).toEqual(["Orders"]);
  });

  it("본문 · 경로의 비밀 값 참조", () => {
    for (const own of [
      { bodyType: "json", bodyTemplate: `{"a":"${VAULT}"}` },
      { path: `/t/${VAULT}` },
    ])
      expect(
        labels(check({ s: server(), e: endpoint(own) }).blocked, "vaultBody"),
      ).toEqual(["Orders"]);
  });

  it("서버 실행 API", () => {
    expect(
      labels(
        check({ s: server(), e: endpoint({ executionMode: "server" }) })
          .blocked,
        "serverRun",
      ),
    ).toEqual(["Orders"]);
  });

  it("형식이 틀린 API 서버 주소 — 주소의 계정은 보이지 않는다", () => {
    const checks = check({
      s: server({ baseUrl: `https://user:${SECRET}@erp.example` }),
    });
    expect(labels(checks.blocked, "serverAddress")).toEqual(["ERP (main)"]);
    expect(JSON.stringify(checks)).not.toContain(SECRET);
  });

  it("바이트가 없는 자산 — 쓰는 요소와 서체를 보인다", () => {
    const ref = `asset:sha256-${"a".repeat(64)}`;
    const font = `asset:sha256-${"b".repeat(64)}`;
    const content = contentOf(
      { n: node({ props: { src: { kind: "set", value: ref } } }) },
      {},
      {
        fontRegistry: {
          version: 2,
          faces: [{ id: "f", family: "Own", source: { url: font } }],
        },
      },
    );
    const checks = checkBundle({
      content,
      missingAssets: new Set([ref, font]),
      outsideFonts: [],
      unsetRules: 0,
    });
    expect(checks.blocked).toEqual([
      {
        id: "missingAsset",
        items: [
          { label: "Hero", target: { kind: "node", id: "n" } },
          { label: "Own" },
        ],
      },
    ]);
  });

  it("문서 검증 실패", () => {
    expect(
      labels(check({}, { documentError: "UNOWNED_ENTRY" }).blocked, "document"),
    ).toEqual(["UNOWNED_ENTRY"]);
  });
});

describe("알림", () => {
  it("깨끗한 문서에는 아무것도 없다", () => {
    expect(check({ n: node() })).toEqual({ blocked: [], notices: [] });
  });

  it("인증 값으로 보이는 것과 그 밖의 글자 값을 가른다", () => {
    const { notices } = check({
      s: server(),
      e: endpoint({
        headers: [row("X-Session-Name", "abc"), row("Accept", "text/csv")],
        queryParams: [row("size", "20"), row("page", "{{page}}")],
      }),
    });
    expect(labels(notices, "suspect")).toEqual(["Orders · X-Session-Name"]);
    expect(labels(notices, "plain")).toEqual(["Orders · Accept, size"]);
  });

  it("본문의 key 는 막지 않는다 — 정렬 · 필터의 흔한 이름이다. 토큰 모양의 값은 막는다", () => {
    const at = (bodyTemplate: string) =>
      check({ s: server(), e: endpoint({ bodyType: "json", bodyTemplate }) });
    const plain = at(`{"sort":{"key":"name"}}`);
    expect(plain.blocked).toEqual([]);
    expect(labels(plain.notices, "suspect")).toEqual(["Orders · key"]);
    expect(
      labels(at(`{"key":"Bearer ${SECRET}"}`).blocked, "credential"),
    ).toEqual(["Orders · key"]);
    expect(
      labels(
        check({ s: server(), e: endpoint({ queryParams: [row("key", "x")] }) })
          .blocked,
        "credential",
      ),
    ).toEqual(["Orders · key"]);
  });

  it("표에 적힌 틀린 이미지 주소가 점검을 멈추지 않는다", () => {
    const { notices } = check({
      c: {
        kind: "collection",
        name: "People",
        mockData: [{ photo: "http://192.168.0.256/a.png" }],
      },
    });
    expect(labels(notices, "outsideAddress")).toHaveLength(1);
  });

  it("API 서버의 목록", () => {
    expect(labels(check({ s: server() }).notices, "servers")).toEqual([
      "main — https://dev.example/api · same-origin",
    ]);
  });

  it("다른 주소로 올리는 파일 업로드 — 쿠키가 가면 알리지 않는다", () => {
    const upload = node({
      name: "Files",
      props: { endpoint: { kind: "set", value: "files" } },
    });
    const at = (own: Record<string, unknown>) =>
      labels(
        check({
          s: server(own),
          "data:endpoint:files": endpoint(),
          n: upload,
        }).notices,
        "uploadCookies",
      );
    expect(at({})).toEqual(["Files · Orders"]);
    expect(at({ credentials: "include" })).toBeUndefined();
    expect(at({ baseUrl: "/api" })).toBeUndefined();
  });

  it("다른 주소의 이미지 — 링크와 글은 아니다. query 는 보이지 않는다", () => {
    const { notices } = check({
      n: node({
        props: {
          src: { kind: "set", value: `https://cdn.example/a.png?k=${SECRET}` },
          href: { kind: "set", value: "https://link.example/" },
          children: { kind: "set", value: "https://text.example/" },
        },
        fills: [{ kind: "image", url: "//img.example/b.jpg" }],
      }),
      c: {
        kind: "collection",
        name: "People",
        mockData: [
          { photo: "https://faces.example/1.webp", site: "https://x.y" },
        ],
      },
    });
    expect(labels(notices, "outsideAddress")).toEqual(
      [
        "Hero — img.example/b.jpg",
        "Hero — cdn.example/a.png",
        "People — faces.example",
      ].sort(
        (a, b) =>
          labels(notices, "outsideAddress")!.indexOf(a) -
          labels(notices, "outsideAddress")!.indexOf(b),
      ),
    );
    expect(JSON.stringify(notices)).not.toContain(SECRET);
  });

  it("이미지 주소는 요소·페이지·프로젝트 변수의 기본값으로 풀고 주소를 쓰는 요소에 알린다", () => {
    const image = (name: string, value: unknown) =>
      node({ name, props: { src: { kind: "set", value } } });
    const { notices, blocked } = check({
      p: { kind: "page", children: ["box", "sibling", "projectImage", "byId"] },
      box: node({ children: ["first", "second"] }),
      first: image("첫째", "{{ picture }}"),
      second: image("둘째", "{{ cdn.base }}/logo.png?key=" + SECRET),
      sibling: image("다른 요소", "{{ cdn.base }}"),
      projectImage: image("프로젝트", "{{ globalImage }}"),
      byId: image("참조", { kind: "var", ref: "!var.v1" }),
      other: { kind: "page", children: ["otherImage"] },
      otherImage: image("다른 페이지", "{{ picture }}"),
      v1: {
        kind: "stateVariable",
        ownerId: "p",
        name: "picture",
        valueType: "string",
        defaultValue: "https://cdn.example/avatar.png",
      },
      v2: {
        kind: "stateVariable",
        ownerId: "box",
        name: "cdn",
        valueType: "object",
        defaultValue: { base: "//media.example" },
      },
      v3: {
        kind: "projectVariable",
        name: "globalImage",
        valueType: "string",
        defaultValue: "https://global.example/logo",
      },
      v4: {
        kind: "stateVariable",
        ownerId: "other",
        name: "picture",
        valueType: "string",
        defaultValue: "/local.png",
      },
    });
    expect(blocked).toEqual([]);
    expect(notices.find(({ id }) => id === "outsideAddress")?.items).toEqual([
      {
        label: "첫째 — cdn.example/avatar.png",
        target: { kind: "node", id: "first" },
      },
      {
        label: "둘째 — media.example/logo.png",
        target: { kind: "node", id: "second" },
      },
      {
        label: "프로젝트 — global.example/logo",
        target: { kind: "node", id: "projectImage" },
      },
      {
        label: "참조 — cdn.example/avatar.png",
        target: { kind: "node", id: "byId" },
      },
    ]);
    expect(JSON.stringify(notices)).not.toContain(SECRET);
  });

  it("컴포넌트 원본의 이미지는 인스턴스마다 전달한 입력으로 주소를 확인한다", () => {
    const definitionId = "project:definition:card";
    const root = "project:node:card";
    const literal = "project:node:literal";
    const reference = "project:node:reference";
    const instance = (value: string) =>
      node({
        definitionId,
        props: { picture: { kind: "set", value } },
      });
    const { notices } = check({
      page: { kind: "page", children: [literal, reference] },
      [definitionId]: {
        kind: "definition",
        mode: "composite",
        templateRootId: root,
      },
      [root]: node({ children: ["img"] }),
      img: node({ props: { src: { kind: "set", value: "{{ picture }}" } } }),
      input: {
        kind: "stateVariable",
        ownerId: root,
        name: "picture",
        valueType: "string",
        input: { propertyKey: "picture" },
        defaultValue: "https://unused.example/default.png",
      },
      "project:stateVariable:avatar": {
        kind: "stateVariable",
        ownerId: "page",
        name: "avatar",
        valueType: "string",
        defaultValue: "https://page.example/avatar.png?private=1",
      },
      [literal]: instance("https://direct.example/avatar.png"),
      [reference]: instance("!var.project:stateVariable:avatar"),
    });
    expect(labels(notices, "outsideAddress")?.sort()).toEqual([
      "Hero — direct.example/avatar.png",
      "Hero — page.example/avatar.png",
    ]);
  });

  it("쓰지 않는 주소, 리터럴, 텍스트, 링크는 외부 이미지로 세지 않는다", () => {
    const { notices } = check({
      n: node({
        props: {
          src: { kind: "set", value: "\\{{ image }}" },
          href: { kind: "set", value: "{{ image }}" },
          children: { kind: "set", value: "{{ image }}" },
        },
      }),
      v: {
        kind: "projectVariable",
        name: "image",
        valueType: "string",
        defaultValue: "https://cdn.example/icon.png",
      },
    });
    expect(labels(notices, "outsideAddress")).toBeUndefined();
  });

  it("변수의 기본값 · 사이트 설정 · 서체 · 대상 없는 규칙", () => {
    const { notices } = check(
      {
        v: { kind: "projectVariable", name: "apiKey", defaultValue: SECRET },
        w: { kind: "stateVariable", name: "count", defaultValue: 3 },
        o: {
          kind: "projectVariable",
          name: "config",
          defaultValue: { token: SECRET },
        },
        n: node({
          visual: {
            fontFamily: { kind: "set", value: "adobe-clean-spectrum-vf" },
          },
        }),
      },
      { outsideFonts: ["Far"], unsetRules: 2 },
      {
        site: {
          access: { kind: "password" },
          redirects: [{ from: "/a", to: "/b", permanent: false }],
        },
      },
    );
    expect(labels(notices, "variables")).toEqual(["apiKey", "config"]);
    expect(labels(notices, "siteSettings")).toEqual(["access", "redirects"]);
    expect(labels(notices, "outsideFonts")).toEqual(["Far"]);
    expect(labels(notices, "unsetRules")).toEqual(["2"]);
    expect(labels(notices, "removedFont")).toEqual(["Hero"]);
    expect(JSON.stringify(notices)).not.toContain(SECRET);
  });

  it("올린 서체", () => {
    const content = contentOf(
      {},
      {},
      {
        fontRegistry: {
          version: 2,
          faces: [
            {
              id: "f",
              family: "Own",
              weight: "700",
              source: { url: `asset:sha256-${"c".repeat(64)}` },
            },
          ],
        },
      },
    );
    const { notices } = checkBundle({
      content,
      missingAssets: new Set(),
      outsideFonts: [],
      unsetRules: 0,
    });
    expect(labels(notices, "ownFonts")).toEqual(["Own 700"]);
  });
});
