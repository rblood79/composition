type Draw = typeof import("./eventCalendarShapes").eventCalendarShapes;
const load = {
  calendar: () =>
    import("./eventCalendarShapes").then(
      (module) => module.eventCalendarShapes,
    ),
  gantt: () =>
    import("./tableTimelineShapes").then(
      (module) => module.tableTimelineShapes,
    ),
};
type Family = keyof typeof load;
const draw: Partial<Record<Family, Draw>> = {};
const pending = new Set<Family>();
const listeners = new Set<() => void>();

/** 현재 보이는 일정표나 시간축 열의 기하만 읽고 다음 프레임에 다시 그린다. */
export function calendarShapeRenderer(
  family: Family = "calendar",
): Draw | undefined {
  if (!draw[family] && !pending.has(family)) {
    pending.add(family);
    void load[family]()
      .then((renderer) => {
        draw[family] = renderer;
        for (const listener of listeners) listener();
      })
      .catch(() => {})
      .finally(() => pending.delete(family));
  }
  return draw[family];
}

export function subscribeCalendarShapes(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
