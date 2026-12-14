// @vitest-environment node
/**
 * ADR-346 리뷰 h5 — 키가 실린 AI 요청은 redirect 를 따라가지 않는다. 실제 서버 둘 (A 가 302 로 B 를
 * 가리킨다) 로 B 의 수신을 센다 — fetch 대역이 아니라 서버가 본 요청이 근거다.
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { OpenAICompatibleProvider } from "./OpenAICompatibleProvider";

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise<void>((done) => server.close(() => done()))),
  );
});

async function listen(
  handler: Parameters<typeof createServer>[1],
): Promise<{ server: Server; origin: string }> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  return { server, origin: `http://127.0.0.1:${port}` };
}

describe("키가 실린 요청의 redirect", () => {
  it("A 가 B 로 302 를 보내도 B 는 요청도 키도 받지 않는다", async () => {
    const received: Array<string | undefined> = [];
    const b = await listen((req, res) => {
      received.push(req.headers.authorization);
      res.end("data: [DONE]\n\n");
    });
    const a = await listen((_req, res) => {
      res.writeHead(302, { location: `${b.origin}/v1/chat/completions` });
      res.end();
    });

    const provider = new OpenAICompatibleProvider({
      baseUrl: `${a.origin}/v1`,
      model: "m",
      apiKey: "tok-a",
    });
    await expect(
      (async () => {
        for await (const _event of provider.completeWithTools([])) {
          // drain
        }
      })(),
    ).rejects.toThrow();

    expect(received).toEqual([]);
  });
});
