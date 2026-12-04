import { readFileSync } from "node:fs";

export async function openPrototype(p, url, fixture, path) {
  await p.route(url + "/adr332-field-test", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<meta charset=utf-8><div id=root></div><script type=module>import RefreshRuntime from "/@react-refresh"; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>t=>t; window.__vite_plugin_react_preamble_installed__=true;</script>',
    }),
  );
  await p.goto(url + "/adr332-field-test");
  await p.waitForFunction(
    () => window.__vite_plugin_react_preamble_installed__ === true,
  );
  await p.evaluate(async ({ text, path }) => (await import(path)).mount(text), {
    text: readFileSync(fixture, "utf8"),
    path,
  });
}
