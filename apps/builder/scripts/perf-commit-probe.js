// ADR-330 Phase 0 — React commit probe (진단 전용, ratchet 키 아님 — R3: 두 번 재면 ±0.5% 흔들린다).
//
// 쓰는 법: 축소하지 않은 하니스 빌드에서 이름을 읽는다.
//   VITE_COMPOSITION_HARNESS=1 pnpm -F @composition/builder exec vite build --minify false --outDir <dir>
//   PERF_INIT_SCRIPT=apps/builder/scripts/perf-commit-probe.js node apps/builder/scripts/perf-baseline.mjs \
//     --lane frame --serve-dist <dir> --fixed-inputs --classes select --out <out>
//   node apps/builder/scripts/perf-commit-probe-summary.mjs <out> [select]
//
// commit 마다 fiber 를 걷는다. 「다시 그림」 = mount (`alternate` 없음) 또는 `flags & 1` (PerformedWork).
// `alternate.child === child` 인 subtree 는 bailout 이라 건너뛴다 (그 아래 flag 는 앞 commit 의 것).
// 맨 위의 다시 그린 컴포넌트를 그 commit 의 「뿌리」 로 센다. 하니스 recorder 가 부류마다
// `__fiberProbe.reset()` · `snapshot()` 을 불러 `counts.fiberProbe.log` 로 싣는다.
(() => {
  // per-commit: components that re-rendered (PerformedWork=1), the top-most ones ("roots"), totals.
  let log = [];
  let recording = false;
  const nameOf = (f) => {
    const t = f.type;
    if (!t || typeof t === "string") return null;
    if (typeof t === "function") return t.displayName || t.name || "fn";
    if (t.render)
      return t.displayName || t.render.displayName || t.render.name || "fwd";
    if (t.type)
      return (
        t.displayName ||
        t.type.displayName ||
        t.type.name ||
        (t.type.render && (t.type.render.displayName || t.type.render.name)) ||
        "memo"
      );
    return null;
  };
  const visit = (root) => {
    let work = 0,
      mounted = 0,
      hostMount = 0;
    const roots = new Map();
    const names = new Map();
    const sub = new Map();
    const walk = (f, underWork, path, rootKey) => {
      const n = nameOf(f);
      const prev = f.alternate;
      const isMount = !prev;
      const did = n && (isMount || f.flags & 1);
      if (!n && isMount) hostMount++;
      if (did) {
        work++;
        if (isMount) mounted++;
        names.set(n, (names.get(n) ?? 0) + 1);
        if (!underWork) {
          const k = path + ">" + n + (isMount ? "(mount)" : "");
          roots.set(k, (roots.get(k) ?? 0) + 1);
          rootKey = k;
        }
        const e = sub.get(rootKey) ?? [0, 0, {}, {}];
        e[2][n] = (e[2][n] ?? 0) + 1;
        if (isMount) e[3][n] = (e[3][n] ?? 0) + 1;
        e[0]++;
        if (isMount) e[1]++;
        sub.set(rootKey, e);
      }
      // a bailed-out subtree keeps the same child object — its flags are stale, skip it.
      if (!isMount && prev.child === f.child) return;
      const p = n && n.length > 2 && !n.startsWith("$") ? n : path;
      for (let c = f.child; c; c = c.sibling)
        walk(c, underWork || did, p, rootKey);
    };
    walk(root.current, false, "", "");
    return {
      t: Math.round(performance.now()),
      work,
      mounted,
      hostMount,
      sub: [...sub.entries()],
      roots: [...roots.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16),
      names: [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16),
    };
  };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    isDisabled: false,
    inject() {
      return 1;
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    setStrictMode() {},
    onCommitFiberRoot(_id, root) {
      if (recording && log.length < 400) log.push(visit(root));
    },
  };
  addEventListener(
    "pointerdown",
    () => {
      if (recording && log.length < 400)
        log.push({ t: Math.round(performance.now()), ev: "pointerdown" });
    },
    true,
  );
  window.__fiberProbe = {
    reset() {
      recording = true;
      log = [];
    },
    snapshot() {
      return { log };
    },
  };
})();
