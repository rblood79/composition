#!/usr/bin/env node
// adr356-first-screen.mjs — 내보낸 묶음의 첫 화면 시간 (ADR-356 G5 · HC10). 조건은 breakdown §2.5 의 표가 정했다.
//
//   node apps/builder/scripts/adr356-first-screen.mjs --sites <adr356-phase5-live 의 out>/sites --out <dir> [--runs 5]
//
//   끝       `[data-catalog-id]` 가 처음 나온 뒤 두 번째 animation frame (navigation 시작 기준). 서체가 다 온 시각은 따로 적는다
//   캐시     실행마다 새 브라우저 컨텍스트
//   기기     Chrome headless · 1280 × 900 · DPR 1 · CPU 제한 없음 (CPU 4 배는 값만)
//   네트워크 사내망 — HTTP/1.1 · 100 Mbps · 왕복 10 ms / Fast 4G — HTTP/2 (자체 서명 인증서). 둘 다 gzip.
//            압축하지 않는 사내망 서버는 값만
//   판정     단순 · 폼 문서의 중앙값이 둘 다 3 초 미만. 전체 팔레트는 값만. 문서를 번갈아 잰다
// 네트워크 제한은 DevTools 의 것이라 연결을 새로 여는 왕복은 흉내 내지 않는다.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { createSecureServer } from "node:http2";
import { loadavg } from "node:os";
import { extname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { TYPES } from "./adr356BuilderExport.mjs";

const option = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? fallback : process.argv[at + 1];
};
const SITES = resolve(option("--sites"));
const OUT = resolve(option("--out"));
const RUNS = Number(option("--runs", "5"));
mkdirSync(OUT, { recursive: true });

const packed = new Map();
const PLAIN = /\.(?:woff2|png)$/;
const handler = (gzip) => (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  let file = join(SITES, decodeURIComponent(pathname));
  if (pathname.endsWith("/")) file = join(file, "index.html");
  if (!existsSync(file) || !statSync(file).isFile())
    return void res.writeHead(404).end();
  const zip = gzip && !PLAIN.test(file);
  if (zip && !packed.has(file)) packed.set(file, gzipSync(readFileSync(file)));
  const body = zip ? packed.get(file) : readFileSync(file);
  res.writeHead(200, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "content-length": body.length,
    "cache-control": "no-cache",
    ...(zip ? { "content-encoding": "gzip" } : {}),
  });
  res.end(body);
};
const start = (server) =>
  new Promise((done) =>
    server.listen(0, "127.0.0.1", () => done(server.address().port)),
  );
execFileSync(
  "openssl",
  [
    ..."req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=localhost".split(
      " ",
    ),
    ...["-keyout", join(OUT, "key.pem"), "-out", join(OUT, "cert.pem")],
  ],
  { stdio: "ignore" },
);
const servers = [
  createServer(handler(true)),
  createServer(handler(false)),
  createSecureServer(
    {
      key: readFileSync(join(OUT, "key.pem")),
      cert: readFileSync(join(OUT, "cert.pem")),
    },
    handler(true),
  ),
];
const [plain, raw, h2] = await Promise.all(servers.map(start));
const INTRANET = { latency: 10, down: 100e6 / 8, up: 100e6 / 8 };
// (Chrome DevTools 의 Fast 4G: 9 Mbps × 0.9 · 60 ms × 2.75 · 올리기 1.5 Mbps × 0.9)
const FAST_4G = {
  latency: 165,
  down: (9e6 / 8) * 0.9,
  up: (1.5e6 / 8) * 0.9,
};
const CONDITIONS = [
  {
    name: "사내망",
    base: `http://127.0.0.1:${plain}`,
    net: INTRANET,
    judged: true,
  },
  {
    name: "Fast 4G",
    base: `https://127.0.0.1:${h2}`,
    net: FAST_4G,
    judged: true,
  },
  {
    name: "사내망 · 압축 없음",
    base: `http://127.0.0.1:${raw}`,
    net: INTRANET,
  },
  {
    name: "Fast 4G · CPU 4배",
    base: `https://127.0.0.1:${h2}`,
    net: FAST_4G,
    cpu: 4,
  },
];
const DOCUMENTS = [
  { name: "simple", judged: true },
  { name: "form", judged: true },
  { name: "full-palette" },
];
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
async function measure(condition, name) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    locale: "en-US",
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: condition.net.latency,
    downloadThroughput: condition.net.down,
    uploadThroughput: condition.net.up,
  });
  if (condition.cpu)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: condition.cpu });
  let bytes = 0;
  let requests = 0;
  const protocols = new Set();
  cdp.on(
    "Network.loadingFinished",
    (event) => (bytes += event.encodedDataLength),
  );
  cdp.on("Network.responseReceived", ({ response }) => {
    requests += 1;
    protocols.add(response.protocol);
  });
  await page.addInitScript(() => {
    const seen = () => {
      if (!document.querySelector("[data-catalog-id]")) return false;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.__first = performance.now();
          document.fonts.ready.then(() => (window.__fonts = performance.now()));
        }),
      );
      return true;
    };
    new MutationObserver((_list, observer) => {
      if (seen()) observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${condition.base}/${name}/`, { waitUntil: "commit" });
  await page.waitForFunction(() => window.__fonts, null, { timeout: 60_000 });
  const own = await page.evaluate(() => ({
    first: window.__first,
    fonts: window.__fonts,
    visible: document.visibilityState,
  }));
  await context.close();
  return { ...own, bytes, requests, protocols: [...protocols].join() };
}
const load = [loadavg()[0]];
for (const condition of CONDITIONS)
  for (let run = 0; run < RUNS; run += 1)
    for (const { name } of DOCUMENTS)
      results.push({
        condition: condition.name,
        document: name,
        ...(await measure(condition, name)),
      });
load.push(loadavg()[0]);
await browser.close();
for (const server of servers) server.close();

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
let failed = 0;
const table = [];
for (const condition of CONDITIONS)
  for (const document of DOCUMENTS) {
    const own = results.filter(
      (item) =>
        item.condition === condition.name && item.document === document.name,
    );
    const first = median(own.map((item) => item.first));
    const judged = condition.judged && document.judged;
    if (judged && !(first < 3000)) failed += 1;
    table.push({
      condition: condition.name,
      document: document.name,
      judged: judged ? (first < 3000 ? "PASS" : "FAIL") : "값만",
      median: Math.round(first),
      max: Math.round(Math.max(...own.map((item) => item.first))),
      fonts: Math.round(median(own.map((item) => item.fonts))),
      kB: Math.round(median(own.map((item) => item.bytes)) / 1000),
      requests: median(own.map((item) => item.requests)),
      protocol: own[0].protocols,
    });
  }
console.table(table);
console.log(
  `load average ${load.map((value) => value.toFixed(1)).join(" → ")} · 탭 ${[...new Set(results.map((item) => item.visible))].join()} · ${RUNS} 회`,
);
writeFileSync(
  join(OUT, "first-screen.json"),
  JSON.stringify({ load, table, results }, null, 1),
);
process.exit(failed ? 1 : 0);
