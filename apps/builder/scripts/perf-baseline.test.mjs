import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import {
  FRAME_CLASSES,
  loadStorageState,
  measurementSource,
  parseArgs,
  RECORDER_SCRIPT,
  readFixtureWorkload,
  summarizeCoverage,
  summarizeRecording,
  summarizeTaskMetrics,
  waitForCameraSettle,
} from "./perf-baseline.mjs";

test("fixture workload는 현재 페이지 밖 원본 확장도 기록하고 임의 record ID는 정규화한다", () => {
  const capture = (prefix, extra = false) => {
    const records = [
      {
        id: `${prefix}-root`,
        definitionId: "Toolbar",
        parentId: "",
        children: [`${prefix}-child`],
        props: {},
      },
      {
        id: `${prefix}-child`,
        definitionId: "ActionButton",
        parentId: `${prefix}-root`,
        children: [],
        props: { label: "Action 1" },
      },
    ];
    if (extra) {
      records[0].children.push(`${prefix}-extra`);
      records.push({
        id: `${prefix}-extra`,
        definitionId: "ActionButton",
        parentId: `${prefix}-root`,
        children: [],
        props: { label: "Action 2" },
      });
    }
    return JSON.parse(
      JSON.stringify(
        runInNewContext(`(${readFixtureWorkload.toString()})()`, {
          window: {
            __composition_STORE__: {
              getState: () => ({ currentPageId: "home", elements: [] }),
            },
            __COMPOSITION_CATALOG__: {
              workspace: {
                root: {
                  domInputs: new Map(
                    records.map((record) => [record.id, record]),
                  ),
                },
              },
            },
          },
        }),
      ),
    );
  };
  assert.deepEqual(capture("a"), capture("b"));
  assert.deepEqual(capture("a").elements, capture("a", true).elements);
  assert.notDeepEqual(capture("a").resolved, capture("a", true).resolved);
});

test("catalog 실제 viewport session 종료 뒤2RAF까지 기록하고 inactive mirror는 읽지 않는다", async () => {
  const frames = [],
    marks = [];
  let active = true;
  const page = {
    evaluate: (fn, arg) =>
      runInNewContext(`(${fn.toString()})(${arg})`, {
        window: {
          __COMPOSITION_CATALOG__: {
            canvas: { viewportInteractionActive: () => active },
          },
          __composition_VIEWPORT_SYNC__: {
            getState() {
              throw Error("stale mirror");
            },
          },
          __perfRecorder: { mark: (name) => marks.push(name) },
        },
        requestAnimationFrame: (fn) => frames.push(fn),
        setTimeout: () => 1,
        clearTimeout() {},
      }),
  };
  let resolved = false;
  const pending = waitForCameraSettle(page).then((result) => {
    resolved = true;
    return result;
  });
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.equal(resolved, false);
  active = false;
  frames.shift()();
  assert.deepEqual(marks, ["gateOff"]);
  frames.shift()();
  assert.equal(resolved, false);
  frames.shift()();
  const result = await pending;
  assert.equal(result.supported, true);
  assert.equal(result.observedActive, true);
  assert.deepEqual(marks, ["gateOff", "settleEnd"]);
});

test("구버전 session 관측불가에서도 마지막input 적용을위한2RAF는 건너뛰지 않는다", async () => {
  const frames = [];
  const page = {
    evaluate: (fn, arg) =>
      runInNewContext(`(${fn.toString()})(${arg})`, {
        window: {},
        requestAnimationFrame: (fn) => frames.push(fn),
        setTimeout: () => 1,
        clearTimeout() {},
      }),
  };
  let resolved = false;
  const pending = waitForCameraSettle(page).then((result) => {
    resolved = true;
    return result;
  });
  await Promise.resolve();
  assert.equal(resolved, false);
  frames.shift()();
  await Promise.resolve();
  assert.equal(resolved, false);
  frames.shift()();
  const result = await pending;
  assert.equal(result.supported, false);
});

test("실제 session이끝나지않은timeout은 완료표본으로돌려주지않는다", async () => {
  let timeout;
  const page = {
    evaluate: (fn, arg) =>
      runInNewContext(`(${fn.toString()})(${arg})`, {
        window: {
          __COMPOSITION_CATALOG__: {
            canvas: { viewportInteractionActive: () => true },
          },
        },
        requestAnimationFrame() {},
        setTimeout(fn) {
          timeout = fn;
          return 1;
        },
        clearTimeout() {},
      }),
  };
  const pending = waitForCameraSettle(page);
  timeout();
  await assert.rejects(pending, /did not settle/);
});

test("정확 함수 카운트는 표시용 top20 밖의 기존 함수와 실제 0도 보존한다", () => {
  const fn = (name, count) => ({
    functionName: name,
    ranges: [{ startOffset: 0, endOffset: 10, count }],
  });
  const coverage = summarizeCoverage({
    result: [
      {
        url: "http://localhost:5176/src/example.ts",
        functions: [
          ...Array.from({ length: 21 }, (_, i) => fn(`hot${i}`, 100 + i)),
          fn("existingLowRank", 3),
          fn("executedZero", 0),
          { functionName: "rangeMissing", ranges: [] },
        ],
      },
    ],
  });
  assert.equal(coverage.topApp.length, 20);
  assert.equal(
    coverage.topApp.some((f) => f.fn === "existingLowRank"),
    false,
  );
  assert.equal(
    coverage.fullAppCounts.find((f) => f.fn === "existingLowRank").n,
    3,
  );
  assert.equal(
    coverage.fullAppCounts.find((f) => f.fn === "executedZero").n,
    0,
  );
  assert.equal(
    coverage.fullAppCounts.find((f) => f.fn === "notMeasured"),
    undefined,
  );
  assert.equal(
    coverage.fullAppCounts.find((f) => f.fn === "rangeMissing"),
    undefined,
  );
});

test("측정 revision은 다른 worktree 서버의 identity를 읽고 미추적 source도 기록한다", async () => {
  const roots = [];
  const source = await measurementSource("http://localhost:5177", null, {
    fetchRoot: async (url) => {
      assert.equal(url, "http://localhost:5177");
      return "/isolated/before";
    },
    readGit: (root, args) => {
      roots.push(root);
      return args[0] === "rev-parse"
        ? "before-sha\n"
        : " M tracked.ts\n?? new.ts\n";
    },
  });
  assert.deepEqual(roots, ["/isolated/before", "/isolated/before"]);
  assert.equal(source.head, "before-sha");
  assert.deepEqual(source.dirtyFiles, [" M tracked.ts", "?? new.ts"]);
  assert.equal(source.source.kind, "dev-server-worktree");
});

test("source를 확인할 수 없으면 실행 cwd의 HEAD로 위장하지 않고 미확인으로 남긴다", async () => {
  const source = await measurementSource("http://unverified", null, {
    fetchRoot: async () => {
      throw Error("unavailable");
    },
    readGit: () => {
      throw Error("cwd git must not run");
    },
  });
  assert.equal(source.head, null);
  assert.equal(source.dirtyFiles, null);
  assert.equal(source.source.kind, "unverified");
});

test("배포 번들은 build manifest의 revision을 사용한다", async () => {
  const source = await measurementSource(
    "http://localhost:4197",
    { head: "bundle-sha", dirtyFiles: [" M own.ts"] },
    {
      fetchRoot: async () => {
        throw Error("no dev fetch");
      },
    },
  );
  assert.equal(source.head, "bundle-sha");
  assert.deepEqual(source.dirtyFiles, [" M own.ts"]);
});

test("theme-switch는 활성 테마의 colorModel을 두 전환 표본에 유지한다", async () => {
  for (const colorModel of [undefined, "adaptive-v1"]) {
    const created = [];
    class Layout {
      computeLayout() {}
    }
    class Root {
      layout = new Layout();
      flatten() {}
      plan() {}
      loadInitial() {}
    }
    const workspace = {
      root: new Root(),
      themeState: { snapshot: () => ({ preset: { colorModel } }) },
      newId: () => `theme-${created.length}`,
      execute() {},
    };
    const page = {
      evaluate: (fn, arg) =>
        runInNewContext(`(${fn.toString()})(${JSON.stringify(arg)})`, {
          window: {
            __COMPOSITION_CATALOG__: {
              workspace,
              commands: {
                createTheme: (input) => {
                  created.push(input.theme);
                  return input;
                },
                setActiveTheme: (input) => input,
              },
            },
          },
          performance: { now: () => 0 },
          requestAnimationFrame: (callback) => callback(),
        }),
    };
    await FRAME_CLASSES["theme-switch"](page, { fixedInputs: true }, 1);
    assert.equal(created.length, 2);
    for (const theme of created) {
      assert.equal(theme.preset.colorModel, colorModel);
      assert.equal(
        Object.hasOwn(theme.preset, "colorModel"),
        colorModel !== undefined,
      );
    }
  }
});

test("production port 인증은 같은 hostname에만 메모리에서 복사한다", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "composition-perf-auth-"));
  t.after(async () => {
    const { rm } = await import("node:fs/promises");
    await rm(dir, { recursive: true, force: true });
  });
  const path = join(dir, "state.json");
  writeFileSync(
    path,
    JSON.stringify({
      origins: [
        {
          origin: "http://localhost:5173",
          localStorage: [
            { name: "composition-license-auth", value: "fixture" },
          ],
        },
      ],
    }),
  );
  const local = loadStorageState(path, "http://localhost:4173");
  assert.equal(local.origins.length, 2);
  assert.equal(local.origins[1].origin, "http://localhost:4173");
  assert.equal(local.origins[1].localStorage[0].value, "fixture");
  assert.equal(
    loadStorageState(path, "http://other.test:4173").origins.length,
    1,
  );
});

async function record(samples, layerTreeRows = 0) {
  let now = 0;
  let next;
  const window = {};
  runInNewContext(RECORDER_SCRIPT, {
    window,
    performance: { now: () => now },
    document: {
      querySelectorAll: (selector) => {
        assert.equal(selector, '.layer-tree--rac-virtualized [role="row"]');
        return { length: layerTreeRows };
      },
    },
    requestAnimationFrame: (callback) => {
      next = callback;
    },
  });
  window.__perfRecorder.start();
  for (const [timestamp, callbackTime] of samples) {
    now = callbackTime;
    next(timestamp);
  }
  return window.__perfRecorder.stop();
}

test("frame 결과에 LayerTree로 scope한 가시 행 수를 기록한다", async () => {
  const result = summarizeRecording(await record([[10, 11]], 17));
  assert.equal(result.layerTreeRows, 17);
});

test("Navigator 측정은 실제 root를 펼쳐 5k 창 렌더를 활성화한다", async () => {
  const source = await readFile(
    new URL("./perf-baseline.mjs", import.meta.url),
    "utf8",
  );
  assert.match(source, /button\[aria-label\^="Expand "\]/);
  assert.match(source, /finalRows <= 1/);
  assert.match(source, /await expandLayerTreeRoot\(page\)/);
});

test("callback 지연 증가를 RAF cadence 누락으로 집계하지 않는다", async () => {
  const rec = await record([
    [10, 11],
    [26, 41],
    [42, 43],
  ]);
  const result = summarizeRecording(rec);
  assert.equal(result.frames, 3);
  assert.equal(result.gapMax, 30);
  assert.equal(result.dropPct, 33.3);
  assert.equal(result.rafTimestampGap.count, 2);
  assert.equal(result.rafTimestampGap.max, 16);
  assert.equal(result.rafTimestampGap.overThreshold, 0);
  assert.equal(result.callbackDelay.max, 15);
  assert.equal(result.gapEvents[0].rafGap, 16);
});

test("실제 RAF timestamp 간격 초과를 별도로 보존한다", async () => {
  const result = summarizeRecording(
    await record([
      [10, 11],
      [60, 61],
    ]),
  );
  assert.equal(result.rafTimestampGap.max, 50);
  assert.equal(result.rafTimestampGap.overThresholdPct, 100);
  assert.equal(result.callbackDelay.max, 1);
  assert.equal(result.gapEvents[0].rafGap, 50);
});

test("첫 callback 대기는 기존 gap에만 포함하고 RAF 간격을 만들지 않는다", async () => {
  const result = summarizeRecording(await record([[40, 42]]));
  assert.equal(result.gapMax, 42);
  assert.equal(result.dropPct, 100);
  assert.equal(result.rafTimestampGap.count, 0);
  assert.equal(result.rafTimestampGap.overThresholdPct, 0);
  assert.equal(result.gapEvents[0].rafGap, null);
});

test("선택 driver 기본값과 명시 옵션을 검증한다", () => {
  assert.equal(parseArgs([]).selectionDriver, "external-props");
  assert.equal(
    parseArgs(["--selection-driver", "id-only"]).selectionDriver,
    "id-only",
  );
  assert.throws(
    () => parseArgs(["--selection-driver", "typo"]),
    /selection driver/,
  );
});

test("계측 옵션을 검증하고 누락된 CPU 지표를 0으로 만들지 않는다", () => {
  assert.equal(parseArgs(["--fixed-inputs"]).fixedInputs, true);
  assert.equal(
    parseArgs(["--cpu-time-domain", "threadTicks"]).cpuTimeDomain,
    "threadTicks",
  );
  assert.throws(
    () => parseArgs(["--cpu-time-domain", "invalid"]),
    /cpu time domain/,
  );
  assert.throws(() => parseArgs(["--cold-entries", "1"]), /project URL/);
  assert.equal(parseArgs(["--fixture-kind", "refs"]).fixtureKind, "refs");
  assert.throws(() => parseArgs(["--fixture-kind", "unknown"]), /fixture/);
  assert.throws(() => parseArgs(["--cpu-throttle", "0"]), /throttle/);
  assert.equal(parseArgs([]).instrumentation, "on");
  assert.equal(parseArgs(["--instrumentation", "off"]).instrumentation, "off");
  assert.throws(
    () => parseArgs(["--instrumentation", "bad"]),
    /instrumentation/,
  );
  assert.equal(summarizeTaskMetrics([], []), null);
  const metrics = (timestamp, task) => [
    { name: "Timestamp", value: timestamp },
    { name: "TaskDuration", value: task },
  ];
  assert.deepEqual(summarizeTaskMetrics(metrics(10, 2), metrics(20, 2.5)), {
    seconds: 10,
    taskMs: 500,
    taskMsPerSecond: 50,
  });
});

test("고정 wheel 입력은 RAF 속도가 달라도 같은 입력 개수와 순서를 재생한다", async () => {
  const traces = [];
  for (const rafDelay of [8, 40]) {
    let now = 0;
    const events = [];
    const canvas = {
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
      }),
      dispatchEvent: (e) => events.push([e.deltaX, e.deltaY]),
    };
    const page = {
      evaluate: (fn, args) =>
        runInNewContext(`(${fn.toString()})(args)`, {
          args,
          window: {
            __composition_STORE__: {
              getState: () => ({ setSelectedElement() {} }),
            },
          },
          document: { querySelector: () => canvas },
          performance: { now: () => now },
          WheelEvent: class {
            constructor(_name, init) {
              Object.assign(this, init);
            }
          },
          requestAnimationFrame: (cb) => {
            now += rafDelay;
            cb();
          },
          setTimeout: (cb, delay) => {
            now += delay;
            cb();
          },
        }),
    };
    await FRAME_CLASSES.pan(page, { fixedInputs: true }, 1000);
    assert.equal(events.length, 60);
    traces.push(events);
  }
  assert.deepEqual(traces[0], traces[1]);
});

test("page-jump-zoom은 먼 페이지에서 한 번 flush하고 줌·팬 기록만 센다", async () => {
  const events = [];
  let recorded = 0;
  let flushed = false;
  const frames = new Map([
    ["home", { x: 0, y: 0, width: 100, height: 100 }],
    ["far", { x: 10000, y: 0, width: 100, height: 100 }],
  ]);
  const canvas = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    dispatchEvent(e) {
      events.push(e.ctrlKey ? "zoom" : "pan");
      recorded++;
    },
  };
  const window = {
    __COMPOSITION_CATALOG__: {
      workspace: {
        root: { pageFrameRects: () => frames },
        session: { setPage: (id) => events.push(id) },
      },
      canvas: {
        camera: () => ({ zoom: 1 }),
        setCamera: () => {
          recorded += 20;
        },
      },
    },
    __composition_STORE__: { getState: () => ({ setSelectedElement() {} }) },
    __composition_RENDER_PATH_DEBUG__: {
      flushWarmup: () => {
        events.push("flush");
        recorded += 10;
        flushed = true;
      },
    },
    __composition_NODE_PICTURE_CACHE_DEBUG__: { warmRoom: () => 10 },
    __composition_RENDER_COUNTERS__: {
      snapshot: () => ({
        contentRecordedElements: recorded,
        warmPassRebuilt: flushed ? 3 : 2,
        pictureWarmRecorded: flushed ? 15 : 5,
      }),
    },
  };
  const page = {
    evaluate: (fn, args) =>
      runInNewContext(`(${fn})(args)`, {
        args,
        window,
        document: { querySelector: () => canvas },
        performance: { now: () => 0 },
        WheelEvent: class {
          constructor(_type, init) {
            Object.assign(this, init);
          }
        },
        requestAnimationFrame: (cb) => cb(),
        setTimeout: (cb) => cb(),
      }),
  };
  const counts = await FRAME_CLASSES["page-jump-zoom"](
    page,
    { fixedInputs: true },
    50,
  );
  assert.deepEqual(events, [
    "far",
    "flush",
    "zoom",
    "zoom",
    "zoom",
    "pan",
    "pan",
    "pan",
    "home",
  ]);
  assert.equal(counts.contentRecordedElements, 6);
  assert.deepEqual(
    { ...counts.warmupAtArrival },
    { warmRoom: 10, passesStarted: 1, picturesRecorded: 10 },
  );
});

test("summary는 최근 버퍼와 전체 호출 수·누적 시간·p99를 구분한다", async () => {
  const rec = await record([[10, 11]]);
  rec.ms = 10000;
  rec.perf = [
    {
      label: "render.frame",
      count: 1000,
      totalCount: 1200,
      totalDurationMs: 60,
      p50: 0.05,
      p95: 0.1,
      p99: 0.2,
      max: 0.3,
    },
  ];
  const sample = summarizeRecording(rec).measuredDurations["render.frame"];
  assert.equal(sample.count, 1000);
  assert.equal(sample.totalCount, 1200);
  assert.equal(sample.p99, 0.2);
  assert.equal(sample.inclusiveMsPerSecond, 6);
});

test("recorder는 계측 off를 적용하고 종료할 때 이전 설정을 복원한다", async () => {
  let enabled = true;
  const changes = [];
  const window = {
    __composition_PERF__: {
      isRecordingEnabled: () => enabled,
      setRecordingEnabled: (value) => {
        enabled = value;
        changes.push(value);
      },
      snapshotAll: () => [],
    },
  };
  runInNewContext(RECORDER_SCRIPT, {
    window,
    performance: { now: () => 10 },
    document: { querySelectorAll: () => [] },
    requestAnimationFrame: () => {},
  });
  window.__perfRecorder.start({ instrumentation: "off" });
  assert.equal(enabled, false);
  await window.__perfRecorder.stop();
  assert.equal(enabled, true);
  assert.deepEqual(changes, [false, true]);
  delete window.__composition_PERF__;
  assert.throws(
    () => window.__perfRecorder.start({ instrumentation: "off" }),
    /API 없음/,
  );
});

test("격리 프로젝트의 IndexedDB를 후속 persistent run용 storage state로 저장한다", async () => {
  const snapshotPath = "/private/tmp/adr203-storage-state.json";
  assert.equal(
    parseArgs(["--save-storage-state", snapshotPath]).saveStorageState,
    resolve(snapshotPath),
  );

  const source = await readFile(
    new URL("./perf-baseline.mjs", import.meta.url),
    "utf8",
  );
  assert.match(source, /context\.storageState\(\{[\s\S]*indexedDB: true/);
});

test("pointer exercise는 실제 canvas mouse click과 선택 결과를 기록한다", async () => {
  assert.equal(parseArgs(["--pointer-exercise"]).pointerExercise, true);

  const source = await readFile(
    new URL("./perf-baseline.mjs", import.meta.url),
    "utf8",
  );
  assert.match(source, /page\.mouse\.click\(probe\.clientX, probe\.clientY\)/);
  assert.match(source, /page\.keyboard\.press\("Meta\+0"\)/);
  assert.match(source, /page\.mouse\.down\(\{ button: "middle" \}\)/);
  assert.match(source, /actualElementId === targetId/);
  assert.match(source, /setSelectedElement\(null\)/);
  assert.match(source, /renderDebug\?\.readCamera\(\)/);
});

test("ID-only driver는 props 투영 없이 실제 선택 handler와 같은 인수를 전달한다", async () => {
  for (const selectionDriver of ["id-only", "external-props"]) {
    const calls = [];
    const props = { style: { color: "red" } };
    const state = {
      get elements() {
        assert.equal(selectionDriver, "external-props");
        return [{ id: "node", props }];
      },
      setSelectedElement: (...args) => calls.push(args),
      clearSelection() {},
    };
    let now = 0;
    const page = {
      evaluate: (fn, args) =>
        runInNewContext(`(${fn.toString()})(args)`, {
          args,
          window: { __composition_STORE__: { getState: () => state } },
          performance: { now: () => now++ },
          setTimeout: (callback) => callback(),
        }),
    };
    await FRAME_CLASSES.select(page, { seedIds: ["node"], selectionDriver }, 2);
    assert.equal(calls.length, 2);
    assert.equal(calls[0][0], "node");
    assert.equal(calls[0].length, selectionDriver === "id-only" ? 1 : 4);
    assert.deepEqual(calls[1], [null]);
    if (selectionDriver === "external-props") {
      assert.equal(calls[0][1], props);
      assert.equal(calls[0][2], props.style);
      assert.equal(Object.keys(calls[0][3]).length, 0);
    }
  }
});

test("--pages N 은 N 페이지를 시드하고 두 번째 페이지 선택은 종전과 같다 (ADR-221 R6)", async () => {
  assert.equal(parseArgs([]).pages, 2);
  assert.equal(parseArgs(["--pages", "22"]).pages, 22);
  assert.throws(() => parseArgs(["--pages", "1"]), /pages/);
  assert.throws(() => parseArgs(["--pages", "2.5"]), /pages/);
  assert.equal(parseArgs([]).zoom, null);
  assert.equal(parseArgs(["--zoom", "0.1"]).zoom, 0.1);
  assert.throws(() => parseArgs(["--zoom", "9"]), /zoom/);
  const source = await readFile(
    new URL("./perf-baseline.mjs", import.meta.url),
    "utf8",
  );
  // 시드 루프가 pageCount 까지 채우고, k=2 의 위치가 종전 (1200, 0) 과 같은 격자식이다.
  assert.match(source, /while \(pages\.length < pageCount\)/);
  assert.match(source, /\{ x: col \* 1200, y: row \* 1100 \}/);
  assert.match(
    source,
    /options\.fixtureKind,\n\s*options\.pages,\n\s*options\.gridGap \?\? undefined,\n\s*options\.pageColumns \?\? undefined,\n\s*\);/,
  );
  // ADR-274: 열 수 고정은 1 ~ 24 정수 (문서 상한) · app-pages · many-pages 전용
  assert.equal(parseArgs([]).pageColumns, null);
  assert.equal(
    parseArgs(["--fixture-kind", "app-pages", "--page-columns", "6"])
      .pageColumns,
    6,
  );
  for (const bad of ["0", "2.5", "25"])
    assert.throws(
      () => parseArgs(["--fixture-kind", "many-pages", "--page-columns", bad]),
      /page-columns 는 1 ~ 24/,
    );
  assert.throws(
    () => parseArgs(["--page-columns", "6"]),
    /app-pages · many-pages 전용/,
  );
  // ADR-274: 모니터 크기 (auto 열 수의 입력) — 기본 null = Playwright 기본 (viewport)
  assert.equal(parseArgs([]).screen, null);
  assert.deepEqual(parseArgs(["--screen", "2560x1440"]).screen, {
    width: 2560,
    height: 1440,
  });
  for (const bad of ["2560", "0x900", "2560.5x1440"])
    assert.throws(() => parseArgs(["--screen", bad]), /screen 은 WxH/);
  // ADR-272: grid 간격은 many-pages 전용
  assert.equal(parseArgs([]).gridGap, null);
  assert.equal(
    parseArgs([
      "--fixture-kind",
      "many-pages",
      "--pages",
      "100",
      "--grid-gap",
      "320",
    ]).gridGap,
    320,
  );
  assert.throws(
    () => parseArgs(["--fixture-kind", "many-pages", "--grid-gap", "-1"]),
    /grid-gap/,
  );
  // `pages`/`page-switch` 는 여전히 home 이 아닌 첫 페이지를 고른다 (회귀 0).
  assert.match(
    source,
    /ctx\.pageIds\.find\(\(id\) => id !== ctx\.homePageId\)/,
  );
  assert.match(source, /pageIds\.find\(\(p\) => p !== home\)/);
});
