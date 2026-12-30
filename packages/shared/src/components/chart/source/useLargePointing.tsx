/**
 * ADR-352 Phase 4 (G4c) — 줄이기 전의 원행을 가리키는 포인터 · 키보드. `useChartTargets` 와 같은 입력 · 같은 낭독 속성 (ADR-327
 * §6 의 목록 그대로) 이고, 대상을 미리 만들지 않는다: 가리킨 하나만 만든다. 가리킨 것은 인덱스의 자리로 기억해 확대 · 크기가
 * 바뀌어도 같은 원행이다.
 */
import { useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { chartWantsTargets, type ChartTarget } from "@composition/rendering";
import type { ChartSelectionState } from "../chartSelection";
import { useTouchPoint } from "../useTouchPoint";
import type { LargePointing, LargePointingInput } from "./chartSource";

interface Held {
  raw: number;
  /** 그 자리의 몇째 점 (선택 · 실행을 켠 선). */
  part: number;
  by: "pointer" | "keys";
}
const PRESS_SLOP = 4;
/** 누르기의 점 여유 — `useChartTargets` 와 같다. */
const PRESS_REACH = 12;
const SR_ONLY: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

const partKey = (target: ChartTarget, part: number) =>
  target.parts ? target.parts[part]?.selectKey : target.selectKey;

export function useLargePointing({
  large,
  props,
  scene,
  range,
  radius,
  keys,
  select,
  selectedKeys,
  pinnable,
  press: pressOf,
  clear,
  pointerOf,
  nameOf,
}: LargePointingInput): LargePointing {
  const keyed = select !== undefined;
  const field = useMemo(
    () =>
      keyed || chartWantsTargets(props)
        ? large.field(props, large.index, scene, range, radius, keyed)
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scene 이 구간 · 크기 · 숨김을 덮는다
    [large, scene, props, keyed],
  );
  const marked = useMemo(
    () => field?.pointsOf(new Set(selectedKeys ?? [])) ?? [],
    [field, selectedKeys],
  );
  const [held, setHeld] = useState<Held | null>(null);
  const [pinned, setPinned] = useState<{ raw: number; plot: boolean } | null>(
    null,
  );
  const down = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef<{ x: number; y: number } | null>(null);
  const dismissed = useRef(false);
  const last = useRef(-1);
  const baseId = useId();
  const itemOf = (raw: number | undefined) =>
    raw === undefined ? -1 : (field?.itemOf(raw) ?? -1);
  const item = itemOf(held?.raw);
  const pinnedItem = itemOf(pinned?.raw);
  const at = pinnedItem >= 0 ? pinnedItem : item;
  const target = useMemo(
    () => (at >= 0 && field ? field.target(at) : null),
    [field, at],
  );
  if (held && item >= 0) last.current = held.raw;
  const hold = (own: number, part: number, by: Held["by"]) => {
    const raw = field!.rawOf(own);
    setHeld((now) =>
      now && now.raw === raw && now.part === part && now.by === by
        ? now
        : { raw, part, by },
    );
  };
  const partsAt = (own: number) =>
    keyed ? Math.max(1, field!.target(own).parts?.length ?? 1) : 1;
  const state = (): ChartSelectionState => ({
    mode: select!.mode,
    selected: select!.selected,
    disallowEmptySelection: select!.disallowEmptySelection,
    // (전체를 펼치는 일은 드물다 — 그때만 key 를 모두 만든다.)
    allKeys: select!.selected === "all" ? (field?.keys() ?? []) : [],
  });
  const press = (
    own: ChartTarget,
    part: number,
    input: "pointer" | " " | "Enter",
  ) => {
    const outcome = pressOf(
      state(),
      partKey(own, part),
      input,
      select!.onAction !== undefined,
    );
    if (outcome?.kind === "select") select!.onChange(outcome.keys);
    else if (outcome?.kind === "action") select!.onAction?.(outcome.key);
    return outcome !== null;
  };
  /** 포인터에 가장 가까운 점 — 누르기면 점 둘레 안이어야 한다. */
  const partAt = (
    own: ChartTarget,
    x: number,
    y: number,
    pressing: boolean,
  ) => {
    if (!own.parts?.length) return 0;
    let best = -1;
    let near = Infinity;
    own.parts.forEach((part, i) => {
      const d = Math.hypot((part.x ?? 0) - x, (part.y ?? 0) - y);
      if (d < near && (!pressing || d <= (part.r ?? 0) + PRESS_REACH)) {
        best = i;
        near = d;
      }
    });
    return best;
  };
  const release = (by: Held["by"]) =>
    setHeld((now) => (now?.by === by ? null : now));
  const chosen = (own: ChartTarget, part: number) => {
    const key = partKey(own, part);
    return (
      key !== undefined &&
      (select?.selected === "all" || (select?.selected.has(key) ?? false))
    );
  };
  const count = field?.count ?? 0;
  const part = held?.part ?? 0;
  const spoken = keyed && item >= 0 && target && pinnedItem < 0;
  const optionId = `${baseId}-option-${held?.raw}-${part}`;
  /** 그림 위의 포인터 자리를 가리킨다. */
  const point = (event: PointerEvent<HTMLElement>) => {
    const from = down.current;
    if (
      from &&
      Math.hypot(event.clientX - from.x, event.clientY - from.y) >= PRESS_SLOP
    )
      down.current = null;
    const before = moved.current;
    moved.current = { x: event.clientX, y: event.clientY };
    if (
      (held?.by === "keys" || dismissed.current) &&
      before?.x === event.clientX &&
      before.y === event.clientY
    )
      return;
    dismissed.current = false;
    const { x, y } = pointerOf(event);
    const own = field?.near(x, y) ?? -1;
    if (own < 0) release("pointer");
    else
      hold(
        own,
        keyed ? Math.max(0, partAt(field!.target(own), x, y, false)) : 0,
        "pointer",
      );
  };
  const touch = useTouchPoint(
    held !== null,
    () => release("pointer"),
    () => setHeld(null),
  );
  /** 누르기 (선택 · 실행 · 고정). */
  const lift =
    keyed || pinnable
      ? (event: PointerEvent<HTMLElement>) => {
          const from = down.current;
          down.current = null;
          if (
            !from ||
            Math.hypot(event.clientX - from.x, event.clientY - from.y) >=
              PRESS_SLOP
          )
            return;
          const { x, y } = pointerOf(event);
          const own = field?.near(x, y) ?? -1;
          if (own < 0) return;
          const pressed = field!.target(own);
          if (!keyed) {
            setPinned({ raw: field!.rawOf(own), plot: true });
            return;
          }
          const on = partAt(pressed, x, y, true);
          if (on < 0) return;
          hold(own, on, "pointer");
          press(pressed, on, "pointer");
        }
      : null;
  const pointing: LargePointing["pointing"] = {
    index: at >= 0 ? at : null,
    target,
    part: pinnedItem < 0 && held?.by === "keys" && target?.parts ? part : null,
    byKeys: held?.by === "keys",
    at: null,
    pin: {
      target: pinnedItem >= 0 ? target : null,
      lost: pinned !== null && pinnedItem < 0,
      open: () => {
        const own = itemOf(last.current);
        if (count > 0)
          setPinned({ raw: field!.rawOf(Math.max(0, own)), plot: false });
      },
      close: () => {
        if (pinned?.plot) setHeld({ raw: pinned.raw, part: 0, by: "keys" });
        setPinned(null);
      },
    },
    listbox: keyed
      ? {
          role: "listbox",
          ...(select.mode === "multiple"
            ? { "aria-multiselectable": true }
            : {}),
          ...(spoken ? { "aria-activedescendant": optionId } : {}),
        }
      : {},
    options: spoken ? (
      <div data-chart-options="" style={SR_ONLY}>
        <div
          id={optionId}
          role="option"
          aria-selected={chosen(target, part)}
          aria-posinset={item + 1}
          aria-setsize={count}
          {...(partKey(target, part) === undefined
            ? { "aria-disabled": true }
            : {})}
        >
          {nameOf(target, target.parts ? part : undefined)}
        </div>
      </div>
    ) : null,
    handlers: {
      onPointerMove: point,
      onPointerLeave: (event) => {
        moved.current = null;
        dismissed.current = false;
        touch.leave(event);
      },
      onPointerUp: (event) => {
        touch.up(event, () => point(event));
        lift?.(event);
      },
      ...(keyed || pinnable
        ? {
            onPointerDown: (event: PointerEvent<HTMLElement>) => {
              down.current =
                event.button === 0
                  ? { x: event.clientX, y: event.clientY }
                  : null;
            },
          }
        : {}),
      onBlur: () => release("keys"),
      onFocus: (event) => {
        if (
          event.target !== event.currentTarget &&
          event.target instanceof SVGElement
        )
          event.currentTarget.focus({ preventScroll: true });
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        touch.forget();
        if (event.key === "Escape" && pinnedItem >= 0) {
          event.preventDefault();
          event.stopPropagation();
          if (pinned?.plot) setHeld({ raw: pinned.raw, part: 0, by: "keys" });
          setPinned(null);
          return;
        }
        if (keys(event)) return;
        if (event.key === " " || event.key === "Enter") {
          if (!keyed && !pinnable) return;
          if (!keyed || event.key === " ") event.preventDefault();
          if (item < 0 || !target) return;
          if (!keyed) {
            if (!event.repeat)
              setPinned({ raw: field!.rawOf(item), plot: true });
          } else if (press(target, part, event.key)) event.preventDefault();
          return;
        }
        if (event.key === "Escape") {
          const cleared = keyed ? clear(state()) : null;
          if (cleared) select!.onChange(cleared);
          else {
            dismissed.current = true;
            setHeld(null);
          }
          return;
        }
        if (count === 0) return;
        const step =
          event.key === "ArrowRight" || event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowUp"
              ? -1
              : 0;
        if (step === 0 && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        const end = event.key === "End" || (step < 0 && item < 0);
        if (step === 0 || item < 0) {
          const own = end ? count - 1 : 0;
          hold(own, end ? partsAt(own) - 1 : 0, "keys");
          return;
        }
        if (part + step >= 0 && part + step < partsAt(item)) {
          hold(item, part + step, "keys");
          return;
        }
        const own = (item + step + count) % count;
        hold(own, step > 0 ? 0 : partsAt(own) - 1, "keys");
      },
    },
  };
  const near =
    field && target ? [...(at > 0 ? [field.target(at - 1)] : []), target] : [];
  return { field, pointing, chosen: marked, near };
}
