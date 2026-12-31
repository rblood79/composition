// adr356BuilderExport.mjs — 빌드한 Builder 를 배포처럼 올리고, 화면의 메뉴로 프로젝트를 가져오고 납품 묶음을 내보낸다
// (ADR-356 G3 · G5 의 확인이 같이 쓴다).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

export const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

export async function listen(handler, host = "0.0.0.0") {
  const server = createServer(handler);
  await new Promise((done) => server.listen(0, host, done));
  return {
    server,
    port: server.address().port,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** GitHub Pages 처럼 — Builder 의 화면 주소는 파일이 아니라 404 상태의 404.html 이 연다. */
export const serveBuilder = (dist) =>
  listen((req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    let file = pathname.startsWith("/composition/")
      ? join(dist, decodeURIComponent(pathname.slice(13)))
      : "";
    if (file && pathname.endsWith("/")) file = join(file, "index.html");
    const found = !!file && existsSync(file) && statSync(file).isFile();
    if (!found) file = join(dist, "404.html");
    res.writeHead(found ? 200 : 404, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    });
    res.end(readFileSync(file));
  });

export async function newProject(page, base, name) {
  await page.goto(`${base}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const field = page.getByRole("textbox", { name: /project name/i });
  await field.fill(name);
  await field.press("Enter");
  await page.waitForURL(/\/builder\//);
  await ready(page);
}

export async function ready(page) {
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
  );
  await page.waitForSelector(".app:not(.builder-booting)");
}

/** 프로젝트 파일을 연 프로젝트로 가져온다 (파일 메뉴가 여는 숨은 파일 칸). */
export async function importProject(page, file) {
  const before = await page.evaluate(() => {
    window.__before = window.__COMPOSITION_CATALOG__.workspace;
    return true;
  });
  await page.locator('.header input[type="file"]').setInputFiles(file);
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace?.runtime &&
      window.__COMPOSITION_CATALOG__.workspace !== window.__before,
  );
  await ready(page);
  return before;
}

/** 파일 메뉴 → 「Export for delivery…」 → zip. `folder` 에 푼다. 점검의 글을 돌려준다. */
export async function exportBundle(page, folder) {
  await page.locator(".header-menu-button").click();
  const at = (key) => page.locator(`[data-menu-key="${key}"]`).first();
  await at("submenu:file").click();
  await page.waitForTimeout(250);
  await at("action:exportDelivery").click();
  const dialog = page.getByRole("dialog", { name: "Export for delivery" });
  await dialog
    .getByText(/^(This makes the files|Fix the items in red)/)
    .waitFor();
  const told = await dialog.innerText();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    dialog
      .getByRole("button", { name: "Download ZIP", exact: true })
      .click({ timeout: 5000 }),
  ]).catch((error) => {
    throw new Error(`내보내지 못했다: ${told}\n${error}`);
  });
  await download.saveAs(`${folder}.zip`);
  await dialog.getByText(/^Exported \d+ files/).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await page.locator(".header-menu-popover").waitFor({ state: "detached" });
  rmSync(folder, { recursive: true, force: true });
  execFileSync("unzip", ["-q", `${folder}.zip`, "-d", folder]);
  return told;
}
