/**
 * 올린 서체 목록의 이벤트 · 저장 키 이름. 값만 있는 모듈이다 — `fonts/initCustomFonts` 는 import 하는
 * 순간 서체를 주입한다.
 */

/** 이 window 의 서체 목록이 바뀌었다 (iframe 은 storage 이벤트를 받는다). */
export const CUSTOM_FONTS_UPDATED_EVENT = "composition:custom-fonts-updated";

/** ADR-235 R7 — 이관 전 원본 레지스트리 (자산으로 백업) 참조. GC root (Phase 3). */
export const FONT_REGISTRY_BACKUP_REF_KEY =
  "composition.font-registry.backup-ref";
