/**
 * FileUpload's lazy edges (ADR-201 HC1): the active branch's loader (`import()` of
 * `./FileUploadActive` with the first file — the only place it is named) and the children sort the
 * idle shell (`FileUpload.tsx`) draws. No static import of the active branch · `resolveUploadEndpoint`
 * · `@composition/upload` here or in the shell.
 */
import { Children, isValidElement, type ReactNode } from "react";

/** 입력 표면으로 분류하는 canonical 자식 type — active 상태에서도 유지된다. */
export const FILE_UPLOAD_INPUT_CHILD_TYPES: ReadonlySet<string> = new Set([
  "DropZone",
  "FileTrigger",
  "ImageCropper",
]);

export type ActiveModule = typeof import("./FileUploadActive");

let cachedActive: Promise<ActiveModule | null> | null = null;

/** active 분기 lazy 로더 — 실패도 캐시 (엔진 로더와 같은 규약). */
export function loadActiveModule(): Promise<ActiveModule | null> {
  if (!cachedActive) {
    cachedActive = import("./FileUploadActive").catch(() => null);
  }
  return cachedActive;
}

export type LazyState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; mod: T }
  | { status: "unavailable" };

/** host 자식 요소의 canonical type — publish `ElementRenderer` 는 `element`, preview 는 `node`. */
function hostChildType(child: ReactNode): string | null {
  if (!isValidElement(child)) return null;
  const props = child.props as Record<string, unknown>;
  const element = props.element as { type?: unknown } | undefined;
  const node = props.node as { type?: unknown } | undefined;
  const type =
    element?.type ?? node?.type ?? (props["data-element-type"] as unknown);
  return typeof type === "string" ? type : null;
}

export function partitionChildren(children: ReactNode): {
  input: ReactNode[];
  rows: ReactNode[];
} {
  const input: ReactNode[] = [];
  const rows: ReactNode[] = [];
  Children.forEach(children, (child) => {
    const type = hostChildType(child);
    if (type && FILE_UPLOAD_INPUT_CHILD_TYPES.has(type)) input.push(child);
    else rows.push(child);
  });
  return { input, rows };
}
