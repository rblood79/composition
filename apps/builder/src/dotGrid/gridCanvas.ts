import {
  approach,
  projectPoint,
  ripplePhase,
  gridStrength,
  GRID_PRESETS,
  type GridMetrics,
  type GridSettings,
  type GridVariant,
} from "./gridMotion";

export function mountGrid(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  variant: GridVariant,
  settings: Required<GridSettings>,
  gridRef: { current: GridMetrics },
  blocked?: (event: PointerEvent) => boolean,
) {
  const host = canvas.parentElement!;
  let pressed = false;
  let mode = settings.mode;
  let strength = gridStrength(settings.strength);
  const preset = GRID_PRESETS[variant];
  const point = { x: 0, y: 0, intensity: 0 };
  let previousRow = new Float32Array(0);
  const hero = preset.fullBleed;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let rect: DOMRect;
  let scrolled = false;
  let visible = true,
    focused = true;
  let raf = 0,
    idle = 0,
    ambientTimer = 0,
    last = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    amount = 0,
    active = false;
  let color = "",
    accent = "",
    surface = "";
  // CSS 타일의 투명도 (--grid-alpha, 모드별). Canvas 패치가 타일과 같은 농도로 덮는다.
  let gridAlpha = 0.4;
  // 강조된 점의 (x, y, intensity). 프레임마다 재사용한다.
  const glowDots: number[] = [];
  let left = 0,
    top = 0,
    width = 0,
    height = 0;
  const allowed = () =>
    !pressed &&
    visible &&
    focused &&
    !document.hidden &&
    !motion.matches &&
    strength > 0 &&
    rect.width > 0 &&
    rect.height > 0;
  const schedule = () => {
    if (!raf && allowed()) raf = requestAnimationFrame(paintGrid);
  };
  function clear() {
    if (width) context.clearRect(left - 1, top - 1, width + 2, height + 2);
    width = 0;
  }
  // 예약된 프레임과 타이머만 멈춘다. 그려 둔 패치와 모션 상태는 건드리지 않는다.
  function halt() {
    cancelAnimationFrame(raf);
    clearTimeout(idle);
    clearTimeout(ambientTimer);
    raf = ambientTimer = last = 0;
  }
  function stop() {
    if (!raf && !width && !active && !ambientTimer) return;
    halt();
    amount = 0;
    active = false;
    clear();
  }
  function reset() {
    stop();
  }
  function restart() {
    stop();
    if (hero) schedule();
  }
  function configure(next: Required<GridSettings>) {
    const modeChanged = next.mode !== mode;
    mode = next.mode;
    strength = gridStrength(next.strength);
    if (modeChanged) colors();
    if (!strength) stop();
    else if (hero || active || amount) schedule();
  }
  function colors() {
    const style = getComputedStyle(canvas);
    color = style.color;
    accent = style.borderTopColor;
    gridAlpha = parseFloat(style.getPropertyValue("--grid-alpha")) || 0.4;
    surface = getComputedStyle(host).backgroundColor;
    if (hero || amount) schedule();
  }
  let appliedDpr = 0;
  function resize() {
    rect = host.getBoundingClientRect();
    scrolled = false;
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.ceil(rect.width * dpr);
    const h = Math.ceil(rect.height * dpr);
    // 같은 크기를 다시 대입해도 비트맵이 다시 할당되므로 바뀐 경우에만 쓴다.
    if (w === canvas.width && h === canvas.height && dpr === appliedDpr) return;
    appliedDpr = dpr;
    canvas.width = w;
    canvas.height = h;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    restart();
  }

  function paintGrid(now: number) {
    raf = 0;
    clearTimeout(ambientTimer);
    const dt = last ? now - last : 16;
    last = now;
    x = approach(x, targetX, dt, 220);
    y = approach(y, targetY, dt, 220);
    amount = approach(
      amount,
      active ? 1 : 0,
      dt,
      active ? 240 : preset.recoveryMs,
    );
    clear();
    if (!hero && !amount) return;

    const grid = gridRef.current;
    const { gap, dotSize } = grid;
    const { radius, glowStrength } = preset;
    // CSS 타일 경계에서만 패치를 교체한다. translate3d와 inset을 적용한 뒤
    // 타일의 중앙(+gap/2)이 radial-gradient의 원점이다.
    left = hero
      ? 0
      : grid.left + Math.floor((x - radius - grid.left) / gap) * gap;
    top = hero ? 0 : grid.top + Math.floor((y - radius - grid.top) / gap) * gap;
    width = hero ? rect.width : Math.ceil((x + radius - left) / gap) * gap;
    height = hero ? rect.height : Math.ceil((y + radius - top) / gap) * gap;
    context.globalAlpha = 1;
    context.fillStyle = surface;
    context.fillRect(left, top, width, height);
    const phase = now * 0.00065;
    const wave = preset.waveStrength
      ? preset.waveStrength * (hero ? strength : 1)
      : 0;
    const lines = mode !== "dots";
    const mesh = mode === "mesh";
    const path = lines ? new Path2D() : undefined;
    if (lines) {
      const length = Math.ceil(width / gap) * 2;
      if (mesh && previousRow.length < length)
        previousRow = new Float32Array(length);
    }

    const small = dotSize <= 0.5;
    const subpixel = small && devicePixelRatio === 1;
    // DPR 1의 작은 점은 CSS 타일 중앙 네 픽셀의 radial-gradient 감쇠를 알파로 반영한다.
    const dotAlpha = subpixel
      ? (gridAlpha * (dotSize + 0.5 - Math.SQRT1_2)) / 0.5
      : gridAlpha;
    const dotRadius = dotSize + 0.22;
    // 큰 점은 강조되지 않은 것을 한 경로로 모아 한 번에 채운다.
    const batched = !lines && !small;
    glowDots.length = 0;
    context.fillStyle = color;
    if (batched) {
      context.globalAlpha = dotAlpha;
      context.beginPath();
    }
    const endX = Math.min(left + width, rect.width + gap);
    const endY = Math.min(top + height, rect.height + gap);
    let firstRow = true;
    for (let oy = top + gap / 2; oy < endY; oy += gap) {
      if (oy < -gap) continue;
      let i = 0;
      const rowPhase = ripplePhase(oy, phase);
      path?.moveTo(left, oy);
      for (let ox = left + gap / 2; ox < endX; ox += gap) {
        if (ox < -gap) continue;
        projectPoint(
          point,
          preset,
          ox,
          oy,
          x,
          y,
          amount * strength,
          wave,
          rowPhase,
        );
        if (!path) {
          if (small) {
            const size = (subpixel ? 1 : dotRadius) + point.intensity * 0.2;
            context.globalAlpha =
              dotAlpha + point.intensity * glowStrength * 0.4;
            context.fillRect(
              point.x - size,
              point.y - size,
              size * 2,
              size * 2,
            );
          } else if (point.intensity) {
            glowDots.push(point.x, point.y, point.intensity);
          } else {
            context.moveTo(point.x + dotRadius, point.y);
            context.arc(point.x, point.y, dotRadius, 0, 2 * Math.PI);
          }
          continue;
        }
        path.lineTo(point.x, point.y);
        if (mesh) {
          // 한 행만 캐시해 위쪽 이웃과 연결한다. 꼭짓점의 변위는 한 번만 계산한다.
          path.moveTo(
            firstRow ? ox : previousRow[i],
            firstRow ? top : previousRow[i + 1],
          );
          path.lineTo(point.x, point.y);
          previousRow[i++] = point.x;
          previousRow[i++] = point.y;
        }
      }
      firstRow = false;
      path?.lineTo(left + width, oy);
    }
    if (batched) {
      context.fill();
      for (let i = 0; i < glowDots.length; i += 3) {
        const glow = glowDots[i + 2] * glowStrength * 0.55;
        context.beginPath();
        context.arc(
          glowDots[i],
          glowDots[i + 1],
          dotRadius + glow,
          0,
          2 * Math.PI,
        );
        context.fillStyle = color;
        context.globalAlpha = dotAlpha;
        context.fill();
        context.fillStyle = accent;
        context.globalAlpha = glow;
        context.fill();
      }
    }
    if (path) {
      if (mesh) {
        let i = 0;
        for (let ox = left + gap / 2; ox < endX; ox += gap) {
          if (ox < -gap) continue;
          path.moveTo(previousRow[i++], previousRow[i++]);
          path.lineTo(ox, top + height);
        }
      }
      context.strokeStyle = color;
      context.globalAlpha = gridAlpha;
      context.stroke(path);
      if (amount) {
        // 그라데이션은 반경 밖에서 투명하므로 그 정사각형만 다시 긋는다.
        context.save();
        context.beginPath();
        context.rect(x - radius, y - radius, radius * 2, radius * 2);
        context.clip();
        const glow = context.createRadialGradient(x, y, 0, x, y, radius);
        glow.addColorStop(0, accent);
        glow.addColorStop(1, "transparent");
        context.strokeStyle = glow;
        context.globalAlpha = amount * strength * glowStrength * 0.45;
        context.stroke(path);
        context.restore();
      }
    }
    if (amount !== (active ? 1 : 0) || x !== targetX || y !== targetY)
      schedule();
    else if (preset.waveStrength > 0 && (hero || active))
      ambientTimer = window.setTimeout(schedule, 40);
  }

  function leave() {
    clearTimeout(idle);
    active = false;
    if (amount) schedule();
  }
  function move(event: PointerEvent) {
    if (pressed || event.buttons) return;
    // 이보다 조밀하면 CSS 타일을 유지해 줌 아웃 때 연산량이 급증하지 않도록 한다.
    if (
      event.pointerType !== "mouse" ||
      gridRef.current.gap < 4 ||
      blocked?.(event)
    ) {
      restart();
      return;
    }
    if (scrolled) {
      rect = host.getBoundingClientRect();
      scrolled = false;
    }
    if (!allowed()) return;
    targetX = event.clientX - rect.left;
    targetY = event.clientY - rect.top;
    if (!amount) {
      x = targetX;
      y = targetY;
      last = 0;
    }
    active = true;
    clearTimeout(ambientTimer);
    clearTimeout(idle);
    idle = window.setTimeout(leave, 1000);
    schedule();
  }
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true };
  host.addEventListener("pointerenter", move, options);
  host.addEventListener("pointermove", move, options);
  host.addEventListener("pointerleave", leave, options);
  window.addEventListener(
    "pointerdown",
    () => {
      pressed = true;
      halt();
    },
    { ...options, capture: true },
  );
  window.addEventListener(
    "pointerup",
    () => {
      pressed = false;
    },
    options,
  );
  window.addEventListener(
    "pointercancel",
    () => {
      pressed = false;
      stop();
    },
    options,
  );
  window.addEventListener(
    "blur",
    () => {
      pressed = false;
      focused = false;
      restart();
    },
    options,
  );
  window.addEventListener(
    "focus",
    () => {
      focused = true;
      restart();
    },
    options,
  );
  document.addEventListener("visibilitychange", restart, options);
  motion.addEventListener("change", restart, options);
  window.addEventListener("resize", resize, options);
  window.addEventListener(
    "scroll",
    () => {
      scrolled = true;
    },
    options,
  );
  // 창 크기가 그대로인 채 모니터 사이를 이동한 경우도 처리한다.
  let resolution: MediaQueryList;
  function watchDpr() {
    resolution = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    resolution.addEventListener("change", onDpr, { once: true });
  }
  function onDpr() {
    resize();
    watchDpr();
  }
  watchDpr();
  const size = new ResizeObserver(resize);
  size.observe(host);
  const intersection =
    window.IntersectionObserver &&
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
  intersection?.observe(host);
  const theme = new MutationObserver(colors);
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-builder-theme"],
  });
  resize();
  colors();
  return {
    reset,
    configure,
    dispose() {
      listeners.abort();
      resolution.removeEventListener("change", onDpr);
      size.disconnect();
      intersection?.disconnect();
      theme.disconnect();
      stop();
    },
  };
}
