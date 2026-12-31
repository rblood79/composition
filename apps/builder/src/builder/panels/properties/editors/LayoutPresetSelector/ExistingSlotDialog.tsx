/**
 * ExistingSlotDialog - 프리셋을 적용하기 전에 물을 것이 있을 때만 여는 다이얼로그
 *
 * - 재배치: 새 프리셋에 자리가 없는 Slot 의 내용을 어디로 옮길지 (기본 = 따로 유지 — 아무것도 지우지 않는다)
 * - 덮어쓰기: 있던 Slot 이 지워진다는 확인
 */

import { memo, useState } from "react";
import { AlertTriangle, LayoutPanelTop } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Modal } from "react-aria-components/Modal";
import { BuilderModalOverlay as ModalOverlay } from "../../../../components/overlay/BuilderModalOverlay";
import { Heading } from "react-aria-components/Heading";
import { PropertySelect } from "../../../../components/property/PropertySelect";
import type { ExistingSlotInfo, PresetLeftoverSlot } from "./types";
import { useI18n } from "@/i18n";
import "../../../../components/overlay/ConfirmDialog.css";

interface ExistingSlotDialogProps {
  /** 다이얼로그 열림 상태 */
  isOpen: boolean;
  /** 기존 Slot 목록 */
  existingSlots: readonly ExistingSlotInfo[];
  /** 적용할 프리셋 이름 */
  presetName: string;
  mode: "rearrange" | "replace";
  /** 재배치: 자리가 없는 Slot 들 */
  leftovers: readonly PresetLeftoverSlot[];
  /** `into` = 자리가 없는 Slot → 내용을 받을 Slot 이름 (없으면 따로 유지) */
  onConfirm: (into: Readonly<Record<string, string>>) => void;
  /** 닫기 콜백 */
  onClose: () => void;
}

/** 이 Slot 이 고를 수 있는 곳 — 다른 행이 고른 곳 중 한쪽이 다른 쪽을 가리게 되는 곳은 뺀다. */
export function leftoverTargets(
  slot: PresetLeftoverSlot,
  leftovers: readonly PresetLeftoverSlot[],
  into: Readonly<Record<string, string>>,
): readonly string[] {
  return slot.targets.filter(
    (name) =>
      !leftovers.some(
        (other) =>
          other.nodeId !== slot.nodeId &&
          into[other.nodeId] === name &&
          ((slot.own && other.filled) || (slot.filled && other.own)),
      ),
  );
}

/** 「따로 유지」 의 선택지 값 — Slot 이름은 비어 있을 수 없다. */
const KEEP = "";

/**
 * ConfirmDialog 와 같은 8 격자 (헤더 48 · 본문 12/18 · 푸터 44 · 버튼 `.control-button` 28).
 * 종전엔 pad 14 18 · shared Button 32 · 문장 두 줄이었다 — 슬롯은 행 28 (이름 mono ·
 * 놓인 요소 수 · 재배치면 옮길 곳) 으로 보여 "무엇이 남고 무엇이 바뀌는지" 가 읽힌다.
 */
export const ExistingSlotDialog = memo(function ExistingSlotDialog({
  isOpen,
  existingSlots,
  presetName,
  mode,
  leftovers,
  onConfirm,
  onClose,
}: ExistingSlotDialogProps) {
  const { t } = useI18n();
  const [into, setInto] = useState<Record<string, string>>({});
  const rearrange = mode === "rearrange";
  const title = t(
    rearrange ? "propertiesPanel.slotLeftover" : "propertiesPanel.slotExisting",
  );
  const rows = rearrange
    ? leftovers.map((slot) => ({
        ...slot,
        count: slot.itemCount,
        targets: leftoverTargets(slot, leftovers, into),
      }))
    : existingSlots.map((slot) => ({
        nodeId: slot.elementId,
        slotName: slot.slotName,
        count: slot.childCount,
        targets: [],
      }));

  return (
    <ModalOverlay
      className="confirm-dialog-overlay"
      isOpen={isOpen}
      isDismissable
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      // portal 로 body 밑에 붙어 builder 토큰 스코프 밖 — 직접 붙인다 (구 주석 참조)
      data-context="builder"
    >
      <Modal className="confirm-dialog-modal existing-slot-dialog">
        {/* className 을 줘야 RAC 기본 `react-aria-Dialog` 가 안 붙는다 — 위젯 사본 generated-Dialog.css
            (overlay archetype, position fixed · pad 30) 가 전역이라 400 상자 밖으로 떠 버린다 */}
        <Dialog
          className="confirm-dialog"
          role="alertdialog"
          aria-label={title}
        >
          <div className="confirm-dialog-header">
            {rearrange ? (
              <LayoutPanelTop size={18} className="existing-slot-dialog__ask" />
            ) : (
              <AlertTriangle size={18} className="existing-slot-dialog__icon" />
            )}
            <Heading className="confirm-dialog-title" slot="title">
              {title}
            </Heading>
          </div>
          <div className="confirm-dialog-body">
            <p>
              {t(
                rearrange
                  ? "propertiesPanel.slotLeftoverBody"
                  : "propertiesPanel.slotExistingBody",
                { preset: presetName },
              )}
            </p>
            <div
              className="existing-slot-dialog__list"
              role="list"
              // (Portaled out of the panel: the field styles need their surface.)
              data-field-surface=""
            >
              {rows.map((slot) => (
                <div
                  key={slot.nodeId}
                  className="existing-slot-dialog__row"
                  role="listitem"
                >
                  <span className="existing-slot-dialog__name">
                    {slot.slotName}
                  </span>
                  <span className="existing-slot-dialog__meta">
                    {t("propertiesPanel.slotChildCount", { count: slot.count })}
                  </span>
                  {rearrange && (
                    <PropertySelect
                      className="existing-slot-dialog__target"
                      label={t("propertiesPanel.slotMoveTo", {
                        name: slot.slotName,
                      })}
                      labelMode="inline"
                      translateLabel={false}
                      translateOptions={false}
                      optionValueMode="literal"
                      value={into[slot.nodeId] ?? KEEP}
                      options={[
                        {
                          value: KEEP,
                          label: t("propertiesPanel.slotKeepArea"),
                        },
                        ...slot.targets.map((name) => ({
                          value: name,
                          label: name,
                        })),
                      ]}
                      onChange={(name) =>
                        setInto((now) => ({ ...now, [slot.nodeId]: name }))
                      }
                    />
                  )}
                </div>
              ))}
            </div>
            <p className="existing-slot-dialog__hint">
              {t(
                rearrange
                  ? "propertiesPanel.slotLeftoverHint"
                  : "propertiesPanel.slotContentWarning",
              )}
            </p>
          </div>
          <div className="confirm-dialog-actions">
            <span className="existing-slot-dialog__summary">
              {t("propertiesPanel.slotFooterCount", { count: rows.length })}
            </span>
            <Button className="control-button" onPress={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              className="control-button"
              data-variant="primary"
              onPress={() => onConfirm(into)}
            >
              {t(
                rearrange
                  ? "propertiesPanel.slotRearrange"
                  : "propertiesPanel.slotReplace",
              )}
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
});

export default ExistingSlotDialog;
