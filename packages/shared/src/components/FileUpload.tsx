/**
 * ADR-335 Phase 2 — FileUpload as a RAC-shaped component (설치본 RAC `DropZone` · `FileTrigger` 의
 * 모양 — breakdown §3): a public `Props` type, `FileUploadContext` read with `useContextProps`,
 * `useRenderProps` for the default class · render props, the queue's state in `useFileUploadState`
 * and the drop · pick intake its DropZone · FileTrigger read in `FileUploadStateContext`.
 *
 * ADR-201 — the large-file uploader's DOM. Two states:
 *   - **idle (the design-time sample)**: the host's children (DropZone · FileTrigger · two sample
 *     ProgressBar rows) as they are — the tree the Canvas draws, so the two agree (R7).
 *   - **active (once a file came in)**: the input surface (the DropZone · FileTrigger children)
 *     stays and the run's rows replace the samples — RAC `GridList` of `ProgressBar`s (name · size ·
 *     progress · R1 error code).
 *
 * This file is the **idle shell** only (HC1): the active branch (endpoint resolution · CSRF · the
 * run's rows) is `import()`ed with the first file (`FileUpload.runtime.ts` `loadActiveModule`), the
 * transfer engine `@composition/upload/react` after it by `loadEngine` — both outside the initial
 * chunk. A load failure is not a throw but the `E_ENGINE_UNAVAILABLE` safe state (the static UI
 * stays · console error 0). The queue is React state only — never written to the document.
 *
 * `endpoint` is an `ApiEndpointDefinition.id` — its URL · headers resolve at run time from the
 * `CollectionDataContext` endpoints (`resolveUploadEndpoint`); no secret in the document (HC7).
 * `dryRun` simulates progress without sending bytes; unset, it follows the endpoint's `uploadDryRun`
 * (the Data panel toggle, default true) — Preview · Publish alike (사용자 결정 2026-11-25). CSRF:
 * server contract §5 — an `XSRF-TOKEN` cookie goes back as an `X-CSRF-TOKEN` header.
 */
import {
  createContext,
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from "react";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkLazy } from "../chunk/chunkLazy";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";

import { useCollectionDataServices } from "../hooks/collectionDataContext";
import {
  FileUploadStateContext,
  type FileUploadIntake,
} from "../upload/fileUploadContext";
import {
  loadUploadEngine,
  type UploadEngineLoader,
} from "../upload/loadUploadEngine";
import { loadActiveModule, partitionChildren } from "./FileUpload.runtime";
import {
  FileUploadInbox,
  FileUploadModuleResource,
} from "./fileUploadResources";
import { racDomElement, type RacDomAttributes } from "./racDomElement";

export { FILE_UPLOAD_INPUT_CHILD_TYPES } from "./FileUpload.runtime";
// (ADR-335 Decision 8 — the Code view imports the parts a FileUpload origin places from this file,
//  S2 `exports/<Component>.ts` style — `codeViewFileExports`: its DropZone · FileTrigger input and
//  the sample ProgressBar rows.)
export { Button } from "./Button";
export { Heading, Text } from "./Content";
export { DropZone } from "./DropZone";
export { FieldLabel } from "./FieldLabel";
export { Label } from "./Field";
export { FileTrigger } from "./FileTrigger";
export { Icon } from "./Icon";
export { Illustration } from "./Illustration";
export { ProgressBar } from "./ProgressBar";
export { ProgressBarValue } from "./ProgressBarValue";
export { FileUploadStateContext };

export interface FileUploadRenderProps {
  /** Files came in and the transfer runs (`data-upload-state="active"`). */
  isActive: boolean;
  /** Whether the uploader takes no files (`data-disabled`). */
  isDisabled: boolean;
}

export interface FileUploadProps
  extends
    Omit<RenderProps<FileUploadRenderProps, "div">, "children">,
    SlotProps,
    RacDomAttributes<HTMLDivElement> {
  /** `ApiEndpointDefinition.id` (the Data panel's API endpoint). */
  endpoint?: string;
  chunkSize?: number;
  parallelUploads?: number;
  /** ms — the Properties panel's `string-array` gives strings too. */
  retryDelays?: ReadonlyArray<number | string>;
  /** Bytes, 0 = no limit. */
  maxFileSize?: number;
  /** The child FileTrigger's (RAC reads it there) — kept on the uploader as its D2 surface. */
  acceptedFileTypes?: string[];
  allowsMultiple?: boolean;
  acceptDirectory?: boolean;
  autoProceed?: boolean;
  showPreview?: boolean;
  isDisabled?: boolean;
  variant?: string;
  size?: string;
  /**
   * Progress without sending bytes. Unset = the endpoint's `uploadDryRun` (default true); publish
   * says false (breakdown §3-4 「preview 안전」 + Phase 4 toggle).
   */
  dryRun?: boolean;
  /** The engine loader (tests · integration). Default = lazy `import("@composition/upload/react")`. */
  loadEngine?: UploadEngineLoader;
  /**
   * The host's children already sorted (the catalog runtime's `fileupload`). Without them the
   * `children` are sorted by their element type (`partitionChildren`).
   */
  inputSurface?: ReactNode;
  sampleRows?: ReactNode;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

export const FileUploadContext =
  createContext<ContextValue<FileUploadProps, HTMLDivElement>>(null);

/**
 * The uploader's blocked state as the S2 InlineAlert (`FileUploadAlert`) — lazy, as the state only
 * comes after a file came in (HC1). Until it loads, or if it cannot (offline —
 * `E_ENGINE_UNAVAILABLE`), the code shows as before.
 */
const LazyFileUploadAlert = chunkLazy(() =>
  import("./FileUploadAlert").then((module) => ({
    default: module.FileUploadAlert,
  })),
);

/** The status line's attributes: a polite live region carrying the code. */
export function useFileUploadStatus(code: string): {
  role: "status";
  "data-code": string;
} {
  return { role: "status", "data-code": code };
}

function StatusCode({ code }: { code: string }) {
  const statusProps = useFileUploadStatus(code);
  return (
    <span className="react-aria-FileUpload-status" {...statusProps}>
      {code}
    </span>
  );
}

/**
 * The uploader's queue: the lazy active module and engine, the files waiting for them, the intake
 * its DropZone · FileTrigger hand files to, and the state it draws (active · the blocked code).
 */
export function useFileUploadState(
  props: Pick<
    FileUploadProps,
    | "endpoint"
    | "chunkSize"
    | "parallelUploads"
    | "retryDelays"
    | "maxFileSize"
    | "autoProceed"
    | "isDisabled"
    | "dryRun"
    | "loadEngine"
  >,
) {
  const {
    endpoint,
    chunkSize,
    parallelUploads,
    retryDelays,
    maxFileSize,
    autoProceed = true,
    isDisabled = false,
    dryRun: dryRunProp,
    loadEngine = loadUploadEngine,
  } = props;
  const services = useCollectionDataServices();
  const endpoints = useMemo(
    () => services.apiEndpointService?.getApiEndpoints() ?? [],
    [services.apiEndpointService],
  );

  const [activeSource] = useState(
    () => new FileUploadModuleResource(loadActiveModule),
  );
  const engineSource = useMemo(
    () => new FileUploadModuleResource(loadEngine),
    [loadEngine],
  );
  const [inbox] = useState(() => new FileUploadInbox());
  const active = useSyncExternalStore(
    activeSource.subscribe,
    activeSource.getSnapshot,
    activeSource.getSnapshot,
  );
  const engine = useSyncExternalStore(
    engineSource.subscribe,
    engineSource.getSnapshot,
    engineSource.getSnapshot,
  );
  const pending = useSyncExternalStore(
    inbox.subscribe,
    inbox.getSnapshot,
    inbox.getSnapshot,
  );
  const [hasIntake, setHasIntake] = useState(false);

  // (The endpoint resolves once the active module came — files wait in `pending` until then.)
  const resolution = useMemo(
    () =>
      active.status === "ready"
        ? active.mod.resolveUploadEndpoint(endpoint, endpoints)
        : null,
    [active, endpoint, endpoints],
  );
  const dryRun =
    dryRunProp ?? (resolution?.ok ? resolution.uploadDryRun : true);
  const transportBlocked = resolution !== null && !dryRun && !resolution.ok;

  const addFiles = useCallback(
    (files: File[]) => {
      if (isDisabled || files.length === 0) return;
      setHasIntake(true);
      inbox.add(files);
      activeSource.load();
    },
    [isDisabled, inbox, activeSource],
  );

  // (The active module came → the engine loads only while the endpoint is open — blocked, the
  //  status line shows the code alone, m4.)
  useEffect(() => {
    if (!hasIntake || resolution === null) return;
    if (transportBlocked) {
      inbox.drain();
      return;
    }
    engineSource.load();
  }, [hasIntake, resolution, transportBlocked, engineSource, inbox]);

  const intake = useMemo<FileUploadIntake>(
    () => ({ addFiles, isDisabled }),
    [addFiles, isDisabled],
  );

  const config = useMemo(
    () =>
      resolution
        ? {
            resolution,
            dryRun,
            chunkSize,
            parallelUploads,
            retryDelays,
            maxFileSize,
            autoProceed,
          }
        : null,
    [
      resolution,
      dryRun,
      chunkSize,
      parallelUploads,
      retryDelays,
      maxFileSize,
      autoProceed,
    ],
  );

  const drain = useCallback(() => inbox.drain(), [inbox]);

  const run =
    hasIntake &&
    active.status === "ready" &&
    engine.status === "ready" &&
    config !== null &&
    !transportBlocked
      ? { Active: active.mod.FileUploadActive, engine: engine.mod, config }
      : null;
  const statusCode = !hasIntake
    ? null
    : transportBlocked
      ? (resolution as { code: string }).code
      : active.status === "unavailable" || engine.status === "unavailable"
        ? "E_ENGINE_UNAVAILABLE"
        : null;

  return { intake, run, pending, drain, statusCode, isDisabled };
}

export function FileUpload(input: FileUploadProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    FileUploadContext,
  );
  const {
    endpoint,
    chunkSize,
    parallelUploads,
    retryDelays,
    maxFileSize,
    acceptedFileTypes: _acceptedFileTypes,
    allowsMultiple: _allowsMultiple,
    acceptDirectory: _acceptDirectory,
    autoProceed,
    showPreview = false,
    isDisabled,
    variant = "default",
    size = "M",
    dryRun,
    loadEngine,
    inputSurface,
    sampleRows,
    children,
    className,
    style,
    render,
    ref: _ref,
    ...rest
  } = props;
  // (acceptedFileTypes · allowsMultiple · acceptDirectory are the child FileTrigger's own props —
  //  RAC reads them there; here they are the D2 surface only.)
  void _acceptedFileTypes;
  void _allowsMultiple;
  void _acceptDirectory;

  const state = useFileUploadState({
    endpoint,
    chunkSize,
    parallelUploads,
    retryDelays,
    maxFileSize,
    autoProceed,
    isDisabled,
    dryRun,
    loadEngine,
  });

  const partitioned = useMemo(
    () =>
      inputSurface !== undefined || sampleRows !== undefined
        ? { input: [inputSurface], rows: [sampleRows] }
        : partitionChildren(children),
    [inputSurface, sampleRows, children],
  );

  const run = state.run;
  // The engine keeps its initial transport. Even for the same URL, a changed cookie rule,
  // scope or header needs a new queue. An equivalent projection must keep the current one.
  const transportKey =
    run && !run.config.dryRun
      ? JSON.stringify(run.config.resolution)
      : undefined;
  const renderProps = useRenderProps({
    className,
    style,
    defaultClassName: "react-aria-FileUpload",
    values: { isActive: run !== null, isDisabled: state.isDisabled },
    render,
  });

  return createElement(
    FileUploadStateContext.Provider,
    { value: state.intake },
    racDomElement(
      "div",
      {
        ...rest,
        className: renderProps.className,
        style: renderProps.style,
        "data-variant": variant,
        "data-size": size,
        "data-disabled": state.isDisabled || undefined,
        "data-upload-state": run ? "active" : "idle",
        "data-rac": "",
        ref,
        children: (
          <>
            {partitioned.input}
            {run ? (
              <run.Active
                key={transportKey}
                mod={run.engine}
                config={run.config}
                pending={state.pending}
                onDrain={state.drain}
                showPreview={showPreview}
              />
            ) : (
              partitioned.rows
            )}
            {state.statusCode ? (
              <ChunkBoundary
                fallback={<StatusCode code={state.statusCode} />}
                failed="fallback"
              >
                <LazyFileUploadAlert
                  className="react-aria-FileUpload-status"
                  code={state.statusCode}
                  blocked
                />
              </ChunkBoundary>
            ) : null}
          </>
        ),
      },
      renderProps.render,
    ),
  );
}
