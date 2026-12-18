import { useEffect, useState } from "react";
import { useDataStore } from "../../../stores/data";
import { resolveScheduleTimeZone } from "../../../../../../../packages/shared/src/collections/scheduleSpan";
import { loadFormulaEngine } from "../../../../../../../packages/shared/src/collections/formula/engine";
import { schemaHasFormula } from "../../../catalogRuntime/formulaEngine";
import { dataCheckSteps, type DataCheckResult } from "../utils/dataCheck";

export type DataCheckState =
  | { status: "pending" }
  | { status: "failed" }
  | { status: "ready"; result: DataCheckResult };

const PENDING: DataCheckState = { status: "pending" };
const SLICE_BUDGET_MS = 6;

/** The Tables surface owns one result. An edit invalidates it immediately; only the open
 * check view schedules a new scan, yielding to input and paint between chunks. */
export function useDataCheck(
  active: boolean,
  projectId: string | undefined,
): DataCheckState {
  const collections = useDataStore((state) => state.collections);
  const [settled, setSettled] = useState<{
    collections: typeof collections;
    projectId: string | undefined;
    state: DataCheckState;
  }>();
  const state =
    settled?.collections === collections && settled.projectId === projectId
      ? settled.state
      : PENDING;
  const ready = state.status === "ready";

  useEffect(() => {
    if (!active || ready) return;
    const tables = [...collections.values()];
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const fail = () => {
      if (!cancelled)
        setSettled({ collections, projectId, state: { status: "failed" } });
    };
    const start = () => {
      if (cancelled) return;
      let scan: ReturnType<typeof dataCheckSteps> | undefined;
      const advance = () => {
        const deadline = performance.now() + SLICE_BUDGET_MS;
        try {
          scan ??= dataCheckSteps(tables, resolveScheduleTimeZone(undefined));
          do {
            const next = scan.next();
            if (next.done) {
              setSettled({
                collections,
                projectId,
                state: { status: "ready", result: next.value },
              });
              return;
            }
          } while (performance.now() < deadline);
          timer = setTimeout(advance, 0);
        } catch {
          fail();
        }
      };
      timer = setTimeout(advance, 0);
    };
    if (tables.some((table) => schemaHasFormula(table.schema))) {
      void loadFormulaEngine().then(start, fail);
    } else {
      start();
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, collections, projectId, ready]);

  return state;
}
