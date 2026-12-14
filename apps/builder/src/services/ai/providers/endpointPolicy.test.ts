/**
 * ADR-134 G2 — secret isolation (D10 / HC13 / R12).
 *
 * 게이트 3개를 코드로 잠근다:
 * 1. `dangerouslyAllowBrowser` 가 없고, 키를 `import.meta.env.VITE_*` 로 읽지 않는다.
 * 2. 원격 endpoint 는 브라우저에서 직접 불리지 않는다 — fetch 자체가 일어나지 않는다.
 * 3. 키는 기본적으로 브라우저에 남지 않는다 (명시 opt-in 전에는 메모리뿐).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isLocalEndpoint,
  LLMProviderError,
  REMOTE_DIRECT_BLOCKED,
  type LLMStreamEvent,
} from "./LLMProvider";
import { OpenAICompatibleProvider } from "./OpenAICompatibleProvider";
import { AnthropicProvider } from "./AnthropicProvider";
import {
  clearAllByokKeys,
  getByokKey,
  isPersistOptedIn,
  keyOrigin,
  listByokOrigins,
  setByokKey,
  setPersistOptIn,
} from "./byokKeyStore";
import {
  isAgentProfileReady,
  resetAgentProfileRegistry,
  getAgentProfileRegistry,
  resolveProvider,
} from "./agentProfiles";

const AI_SRC = join(__dirname, "..");
const LOCAL = "http://localhost:11434";
const OTHER = "http://localhost:11435";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    // 테스트 파일은 게이트 문자열 자체를 담으므로 제외 (자기 매치 방지)
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [full] : [];
  });
}

/** 주석을 뺀 실행 코드만 본다 (설명 문장의 단어가 게이트를 오염시키지 않게). */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

async function collect(
  stream: AsyncGenerator<LLMStreamEvent>,
): Promise<LLMStreamEvent[]> {
  const out: LLMStreamEvent[] = [];
  for await (const event of stream) out.push(event);
  return out;
}

describe("브라우저 비밀 게이트 (G2)", () => {
  const files = sourceFiles(AI_SRC);

  it("dangerouslyAllowBrowser 가 없다", () => {
    const offenders = files.filter((file) =>
      stripComments(readFileSync(file, "utf-8")).includes(
        "dangerouslyAllowBrowser",
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("키를 env 에서 읽지 않는다 (번들 상수화 금지 — HC13)", () => {
    const offenders = files.filter((file) =>
      /import\.meta\.env\.VITE_[A-Z_]*(KEY|TOKEN|SECRET)/.test(
        stripComments(readFileSync(file, "utf-8")),
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe("원격 provider 직접 호출 차단 (HC13 / R12)", () => {
  it("로컬·사설망은 허용, 상용 endpoint 는 아니다", () => {
    for (const url of [
      "http://localhost:11434/v1",
      "http://127.0.0.1:8000/v1",
      "http://192.168.0.42:8080/v1",
      "http://10.1.2.3/v1",
      "http://172.20.0.9/v1",
      "http://gateway.local/v1",
    ]) {
      expect(isLocalEndpoint(url), url).toBe(true);
    }
    for (const url of [
      "https://api.anthropic.com",
      "https://api.openai.com/v1",
      "not-a-url",
      "http://172.15.0.1/v1",
      // 2026-10-05 감사 M7 — 사설 대역은 IPv4 리터럴만. 접두가 같은 원격 도메인은 원격이다.
      "https://10.example.com/v1",
      "https://192.168.attacker.net/v1",
      "https://172.16.evil.com/v1",
      "http://10.1.2.3.example.com/v1",
    ]) {
      expect(isLocalEndpoint(url), url).toBe(false);
    }
  });

  it("원격이면 fetch 가 아예 일어나지 않는다", async () => {
    const impl = vi.fn() as unknown as typeof fetch;
    const provider = new OpenAICompatibleProvider({
      baseUrl: "https://api.openai.com/v1",
      model: "some-model",
      apiKey: "sk-should-never-leave",
      fetchImpl: impl,
    });

    const error = await collect(provider.completeWithTools([])).catch((e) => e);

    expect(error).toBeInstanceOf(LLMProviderError);
    expect((error as Error).message).toContain(REMOTE_DIRECT_BLOCKED);
    expect(impl).not.toHaveBeenCalled();
  });

  it("Anthropic 도 같은 게이트를 지난다", async () => {
    const impl = vi.fn() as unknown as typeof fetch;
    const provider = new AnthropicProvider({
      baseUrl: "https://api.anthropic.com",
      model: "claude-sonnet-5",
      fetchImpl: impl,
    });

    await expect(collect(provider.completeWithTools([]))).rejects.toThrow(
      REMOTE_DIRECT_BLOCKED,
    );
    expect(impl).not.toHaveBeenCalled();
  });
});

describe("BYOK 키 보관 정책 (D10)", () => {
  beforeEach(() => {
    localStorage.clear();
    clearAllByokKeys();
  });

  it("기본은 메모리 — opt-in 전에는 브라우저에 남지 않는다", () => {
    setByokKey("ANTHROPIC_API_KEY", LOCAL, "sk-ant-x", { persist: true });

    expect(getByokKey("ANTHROPIC_API_KEY", LOCAL)).toBe("sk-ant-x");
    expect(isPersistOptedIn()).toBe(false);
    expect(JSON.stringify(localStorage)).not.toContain("sk-ant-x");
  });

  it("opt-in 후에만 저장되고, 해제하면 함께 지워진다", () => {
    setPersistOptIn(true);
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-1", { persist: true });
    expect(JSON.stringify(localStorage)).toContain("tok-1");

    setPersistOptIn(false);
    expect(JSON.stringify(localStorage)).not.toContain("tok-1");
    expect(isPersistOptedIn()).toBe(false);
  });

  it("persist 를 요청하지 않으면 opt-in 중에도 저장하지 않는다", () => {
    setPersistOptIn(true);
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-2");

    expect(JSON.stringify(localStorage)).not.toContain("tok-2");
    expect(getByokKey("GATEWAY_TOKEN", LOCAL)).toBe("tok-2");
  });
});

describe("프로파일 기반 provider 해석", () => {
  beforeEach(() => {
    localStorage.clear();
    clearAllByokKeys();
    resetAgentProfileRegistry();
  });

  it("기본 상태는 미구성 — 모델이 정해지기 전에는 provider 를 만들지 않는다", () => {
    expect(isAgentProfileReady("main")).toBe(false);
    expect(resolveProvider("main")).toBeUndefined();
  });

  it("로컬 endpoint 를 구성하면 provider 가 생기고 키는 별도 저장소에서 온다", () => {
    getAgentProfileRegistry().set("main", {
      provider: "openai-compatible",
      baseUrl: "http://localhost:11434/v1",
      model: "qwen3:14b",
      credentialRef: "GATEWAY_TOKEN",
    });
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-3");

    const provider = resolveProvider("main");
    expect(provider?.model).toBe("qwen3:14b");
    // 프로파일 직렬화에는 키 값이 없다
    expect(JSON.stringify(getAgentProfileRegistry().toJSON())).not.toContain(
      "tok-3",
    );
  });
});

describe("키는 저장한 origin 에만 붙는다 (ADR-346 리뷰 h5)", () => {
  beforeEach(() => {
    localStorage.clear();
    clearAllByokKeys();
    resetAgentProfileRegistry();
  });

  /** main 프로파일을 baseUrl 로 구성하고 요청 한 번의 authorization · redirect 를 잡는다 */
  async function requestOf(baseUrl: string) {
    getAgentProfileRegistry().set("main", {
      provider: "openai-compatible",
      baseUrl,
      model: "qwen3:14b",
      credentialRef: "GATEWAY_TOKEN",
    });
    const calls: RequestInit[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        calls.push(init);
        return new Response("data: [DONE]\n\n", {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }),
    );
    try {
      const provider = resolveProvider("main")!;
      for await (const _event of provider.completeWithTools([])) {
        // drain
      }
    } finally {
      vi.unstubAllGlobals();
    }
    return calls[0];
  }
  const authorizationOf = (init: RequestInit) =>
    (init.headers as Record<string, string>).authorization;

  it("같은 origin 의 요청에만 Bearer 가 붙는다 (대조군)", async () => {
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-a");
    expect(authorizationOf(await requestOf(`${LOCAL}/v1`))).toBe(
      "Bearer tok-a",
    );
  });

  it("endpoint 포트를 바꾸면 같은 이름의 키를 다른 주소로 보내지 않는다", async () => {
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-a");
    expect(authorizationOf(await requestOf(`${OTHER}/v1`))).toBeUndefined();
  });

  it("두 origin 에 각각 키를 넣어도 서로의 키를 쓰지 않는다", async () => {
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-a");
    setByokKey("GATEWAY_TOKEN", OTHER, "tok-b");
    expect(authorizationOf(await requestOf(`${LOCAL}/v1`))).toBe(
      "Bearer tok-a",
    );
    expect(authorizationOf(await requestOf(`${OTHER}/v1`))).toBe(
      "Bearer tok-b",
    );
  });

  it("origin 없이 저장돼 있던 값은 어느 주소에도 붙지 않는다 (다시 입력)", async () => {
    setPersistOptIn(true);
    localStorage.setItem("composition.ai.byok.GATEWAY_TOKEN", "tok-legacy");
    expect(getByokKey("GATEWAY_TOKEN", LOCAL)).toBeUndefined();
    expect(authorizationOf(await requestOf(`${LOCAL}/v1`))).toBeUndefined();
  });

  it("origin 을 만들 수 없는 endpoint 에는 키를 저장하지도 조회하지도 않는다", () => {
    expect(keyOrigin("not a url")).toBeNull();
    expect(keyOrigin("file:///tmp/x")).toBeNull();
    expect(keyOrigin("http://localhost:11434/v1")).toBe(LOCAL);
    expect(listByokOrigins("GATEWAY_TOKEN")).toEqual([]);
  });

  it("요청은 redirect 를 따라가지 않는다", async () => {
    setByokKey("GATEWAY_TOKEN", LOCAL, "tok-a");
    expect((await requestOf(`${LOCAL}/v1`)).redirect).toBe("error");
  });
});
