import type { ComponentProps } from "react";
import { ModalOverlay } from "react-aria-components/Modal";

/** RAC는 aria-modal을 생략한다. Builder 단축키의 모달 경계는 이 표식으로 전달한다. */
export function BuilderModalOverlay(
  props: ComponentProps<typeof ModalOverlay>,
) {
  return <ModalOverlay {...props} data-shortcut-modal="true" />;
}
