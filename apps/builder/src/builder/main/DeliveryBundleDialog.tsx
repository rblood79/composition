/**
 * ADR-356 §7 · §8 — 「납품 묶음 내보내기」: what the delivered folder would not run, then the export. An item that
 * stops it disables the export buttons; a press on an item goes to its element or API.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Modal } from "react-aria-components/Modal";
import { BuilderModalOverlay as ModalOverlay } from "../components/overlay/BuilderModalOverlay";
import "../components/overlay/ConfirmDialog.css";
import "./DeliveryBundleDialog.css";
import { useI18n } from "@/i18n";
import type {
  BundleBlockId,
  BundleCheckGroup,
  BundleCheckTarget,
  BundleNoticeId,
} from "../../lib/delivery/bundleChecks";
import {
  BundleConflictError,
  BundleWriteError,
  pickedFolderTarget,
} from "../../lib/delivery/bundleFolder";
import { BundleRuntimeError } from "../../lib/delivery/bundleRuntime";
import {
  exportDelivery,
  type DeliveryResult,
  type DeliveryStage,
  type PreparedDelivery,
} from "./deliveryBundle";

export interface DeliveryBundleDialogProps {
  /** Makes the public content and checks it. */
  prepare: () => Promise<PreparedDelivery>;
  saveZip: (zip: Blob) => void;
  onGo: (target: BundleCheckTarget) => void;
  onClose: () => void;
}

type State =
  | { kind: "checking" }
  | { kind: "ready"; prepared: PreparedDelivery }
  | {
      kind: "working";
      prepared: PreparedDelivery;
      stage: DeliveryStage;
      done: number;
      total: number;
    }
  | { kind: "done"; prepared: PreparedDelivery; result: DeliveryResult }
  | { kind: "failed"; prepared?: PreparedDelivery; error: unknown };

type FolderPicker = (options: {
  mode: "readwrite";
  id: string;
}) => Promise<FileSystemDirectoryHandle>;
const folderPicker = (): FolderPicker | undefined =>
  (window as unknown as { showDirectoryPicker?: FolderPicker })
    .showDirectoryPicker;

export default function DeliveryBundleDialog({
  prepare,
  saveZip,
  onGo,
  onClose,
}: DeliveryBundleDialogProps) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<State>({ kind: "checking" });
  const first = useRef(prepare);
  useEffect(() => {
    let open = true;
    first.current().then(
      (prepared) => open && setState({ kind: "ready", prepared }),
      (error: unknown) => open && setState({ kind: "failed", error }),
    );
    return () => {
      open = false;
    };
  }, []);

  const size = (bytes: number) =>
    `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1_000_000)} MB`;

  const run = async (prepared: PreparedDelivery, toFolder: boolean) => {
    let root: FileSystemDirectoryHandle | undefined;
    if (toFolder)
      // (first of all: the browser opens the picker only right after the press)
      try {
        root = await folderPicker()!({
          mode: "readwrite",
          id: "composition-delivery",
        });
      } catch (error) {
        // (closed without a choice — anything else is told)
        if (!(error instanceof DOMException && error.name === "AbortError"))
          setState({ kind: "failed", prepared, error });
        return;
      }
    setState({
      kind: "working",
      prepared,
      stage: "runtime",
      done: 0,
      total: 0,
    });
    let over = false;
    try {
      const result = await exportDelivery(prepared, {
        ...(root ? { folder: pickedFolderTarget(root) } : {}),
        // (what comes after the end would lock the dialog as if it still ran)
        onProgress: (stage, done, total) =>
          over || setState({ kind: "working", prepared, stage, done, total }),
      });
      over = true;
      if (result.zip) saveZip(result.zip);
      setState({ kind: "done", prepared, result });
    } catch (error) {
      over = true;
      setState({ kind: "failed", prepared, error });
    }
  };

  // The pressed button is disabled while the export runs, and a disabled element loses the focus: the dialog
  //   takes it, so Escape and Tab still work here.
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!dialog.current?.contains(document.activeElement))
      dialog.current?.focus();
  }, [state.kind]);

  const working = state.kind === "working";
  const prepared = "prepared" in state ? state.prepared : undefined;
  const blocked = (prepared?.checks.blocked.length ?? 0) > 0;
  const showsChecks = state.kind === "ready" || state.kind === "failed";
  const group = (
    level: "blocked" | "notice",
    { id, items }: BundleCheckGroup<BundleBlockId | BundleNoticeId>,
  ) => (
    <section key={id} className="delivery-group" data-level={level}>
      <h3>{t(`delivery.${id}`)}</h3>
      <p>{t(`delivery.${id}Hint`)}</p>
      <ul>
        {items.map(({ label, target }) => (
          <li key={`${label} ${target?.id ?? ""}`}>
            {target ? (
              <Button className="delivery-item" onPress={() => onGo(target)}>
                {label}
              </Button>
            ) : id === "siteSettings" ? (
              t(`delivery.siteSetting.${label}`)
            ) : (
              label
            )}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <ModalOverlay
      className="confirm-dialog-overlay"
      isOpen
      isDismissable={!working}
      isKeyboardDismissDisabled={working}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="delivery-dialog-modal">
        <Dialog
          ref={dialog}
          className="delivery-dialog"
          aria-label={t("delivery.title")}
        >
          <div className="confirm-dialog-header">
            <Heading className="confirm-dialog-title" slot="title">
              {t("delivery.title")}
            </Heading>
          </div>
          <div className="confirm-dialog-body">
            {state.kind === "checking" && (
              <p role="status">{t("delivery.checking")}</p>
            )}
            {state.kind === "failed" && <DeliveryFailure error={state.error} />}
            {working && (
              <div role="status">
                <p>{t(`delivery.stage.${state.stage}`)}</p>
                <progress
                  aria-label={t(`delivery.stage.${state.stage}`)}
                  value={state.total ? state.done : undefined}
                  max={state.total || undefined}
                />
              </div>
            )}
            {showsChecks && prepared && (
              <>
                {state.kind === "ready" && (
                  <p>{t(blocked ? "delivery.blocked" : "delivery.intro")}</p>
                )}
                {prepared.checks.blocked.map((item) => group("blocked", item))}
                {prepared.checks.notices.map((item) => group("notice", item))}
              </>
            )}
            {state.kind === "done" && (
              <DeliveryDone
                result={state.result}
                servers={
                  state.prepared.checks.notices
                    .find(({ id }) => id === "servers")
                    ?.items.map(({ label }) => label) ?? []
                }
                size={size}
              />
            )}
          </div>
          <div className="confirm-dialog-actions">
            <Button
              className="control-button"
              isDisabled={working}
              onPress={onClose}
            >
              {t(state.kind === "done" ? "common.close" : "common.cancel")}
            </Button>
            {state.kind !== "done" && (
              <>
                {folderPicker() && (
                  <Button
                    className="control-button"
                    isDisabled={!prepared || blocked || working}
                    onPress={() => void run(prepared!, true)}
                  >
                    {t("delivery.toFolder")}
                  </Button>
                )}
                <Button
                  className="control-button"
                  data-variant="primary"
                  isDisabled={!prepared || blocked || working}
                  onPress={() => void run(prepared!, false)}
                >
                  {t("delivery.toZip")}
                </Button>
              </>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function DeliveryFailure({ error }: { error: unknown }) {
  const { t } = useI18n();
  // (the other conflicts are about `bundle.json` alone, which their text names)
  const paths =
    error instanceof BundleConflictError && error.reason === "files"
      ? error.paths
      : [];
  const text =
    error instanceof BundleConflictError
      ? t(`delivery.conflict.${error.reason}`)
      : error instanceof BundleRuntimeError
        ? t(`delivery.runtime.${error.problem}`)
        : error instanceof BundleWriteError
          ? t("delivery.writeFailed", {
              path: error.path,
              done: error.done,
              total: error.total,
            })
          : // (by name: the class lives in the lazy design system module)
            (error as Error | undefined)?.name ===
              "DesignSystemNotPublishableError"
            ? t("designSystem.notPublishable", {
                id: (error as { designSystem?: string }).designSystem ?? "",
                reason: (error as { reason?: string }).reason ?? "",
              })
            : t("delivery.failed", {
                message: error instanceof Error ? error.message : String(error),
              });
  return (
    <section className="delivery-group" data-level="blocked" role="alert">
      <h3>{t("delivery.notExported")}</h3>
      <p>{text}</p>
      {paths.length > 0 && (
        <ul>
          {paths.map((path) => (
            <li key={path}>{path}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DeliveryDone({
  result,
  servers,
  size,
}: {
  result: DeliveryResult;
  servers: string[];
  size: (bytes: number) => string;
}) {
  const { t } = useI18n();
  const { folder } = result;
  return (
    <>
      <p role="status">
        {t("delivery.done", { files: result.files, size: size(result.bytes) })}
      </p>
      {folder && (
        <p>
          {t("delivery.folderDone", {
            written: folder.written,
            removed: folder.removed,
          })}
          {folder.configKept && ` ${t("delivery.configKept")}`}
        </p>
      )}
      {folder && folder.configMissing.length > 0 && (
        <section className="delivery-group" data-level="blocked">
          <h3>{t("delivery.configMissing")}</h3>
          <p>{t("delivery.configMissingHint")}</p>
          <ul>
            {folder.configMissing.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </section>
      )}
      {servers.length > 0 && (
        <section className="delivery-group">
          <h3>{t("delivery.servers")}</h3>
          <p>{t("delivery.serversHint")}</p>
          <ul>
            {servers.map((server) => (
              <li key={server}>{server}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="delivery-group">
        <h3>{t("delivery.fonts")}</h3>
        <ul>
          {result.fonts.map(({ name, bytes }) => (
            <li key={name}>
              {name} · {size(bytes)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
