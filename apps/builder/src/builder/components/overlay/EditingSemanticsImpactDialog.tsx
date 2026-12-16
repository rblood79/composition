import { useI18n } from "../../../i18n";
import { useEffect, useState } from "react";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Modal } from "react-aria-components/Modal";
import { BuilderModalOverlay as ModalOverlay } from "./BuilderModalOverlay";
import { AlertTriangle } from "lucide-react";
import {
  resolveEditingSemanticsImpactConfirmation,
  subscribeEditingSemanticsImpactConfirmation,
  type EditingSemanticsConfirmationRequest,
} from "../../utils/editingSemanticsImpactConfirmation";
import "./EditingSemanticsImpactDialog.css";

export function EditingSemanticsImpactDialogHost() {
  const [request, setRequest] =
    useState<EditingSemanticsConfirmationRequest | null>(null);

  useEffect(() => {
    return subscribeEditingSemanticsImpactConfirmation(setRequest);
  }, []);

  return request ? <ImpactDialog request={request} /> : null;
}

function ImpactDialog({
  request,
}: {
  request: EditingSemanticsConfirmationRequest;
}) {
  const { t } = useI18n();
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      resolveEditingSemanticsImpactConfirmation(false);
    }
  };

  const handleCancel = () => {
    resolveEditingSemanticsImpactConfirmation(false);
  };

  const handleContinue = () => {
    resolveEditingSemanticsImpactConfirmation(true);
  };

  const isDetachRequest = request.kind === "detach-instance";
  const resetRequest = request.kind === "origin-reset" ? request : undefined;
  const impactRequest =
    !isDetachRequest && request.kind !== "origin-reset" ? request : undefined;
  const instanceCount = isDetachRequest ? 1 : request.instanceCount;
  const previewInstanceIds = impactRequest
    ? impactRequest.impactedInstanceIds.slice(0, 5)
    : [];
  const hiddenInstanceCount = Math.max(
    0,
    instanceCount - previewInstanceIds.length,
  );
  const title = isDetachRequest
    ? t("command.detachInstance")
    : resetRequest
      ? t("history.labels.resetOrigins")
      : t("impact.title");
  const body = isDetachRequest ? (
    <p>
      {t("impact.detach")} <strong>{request.instanceLabel}</strong>{" "}
      {t("impact.detachHint")}
    </p>
  ) : (
    <>
      <p>
        {request.kind === "origin-reset"
          ? t("impact.reset", { count: request.originCount })
          : t("impact.edit", { name: request.originLabel })}{" "}
        <strong>{t("impact.instances", { count: instanceCount })}</strong>
        {t("impact.ending")}
      </p>
      {resetRequest && resetRequest.lostNodeCount > 0 && (
        <p>
          {t("impact.loss", {
            nodes: resetRequest.lostNodeCount,
            instances: resetRequest.lostInstanceCount,
          })}
        </p>
      )}
      {impactRequest && (
        <p className="editing-impact-meta">
          {t("impact.duration", {
            ms: impactRequest.countDurationMs.toFixed(1),
          })}
        </p>
      )}
    </>
  );

  return (
    <ModalOverlay
      className="editing-impact-overlay"
      isDismissable
      isOpen
      onOpenChange={handleOpenChange}
    >
      <Modal className="editing-impact-modal">
        <Dialog aria-label={t("impact.preview")}>
          <div className="editing-impact-header">
            <AlertTriangle aria-hidden="true" size={18} />
            <Heading className="editing-impact-title" slot="title">
              {title}
            </Heading>
          </div>
          <div className="editing-impact-body">
            {body}
            {previewInstanceIds.length > 0 && (
              <div
                aria-label={t("impact.affected")}
                className="editing-impact-list"
              >
                {previewInstanceIds.map((instanceId) => (
                  <span className="editing-impact-list-item" key={instanceId}>
                    {instanceId}
                  </span>
                ))}
                {hiddenInstanceCount > 0 && (
                  <span className="editing-impact-list-more">
                    {t("impact.more", { count: hiddenInstanceCount })}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="editing-impact-actions">
            <Button className="control-button" onPress={handleCancel}>
              {t("common.cancel")}
            </Button>
            <Button
              autoFocus
              className="control-button"
              data-variant="primary"
              onPress={handleContinue}
            >
              {t("impact.continue")}
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
