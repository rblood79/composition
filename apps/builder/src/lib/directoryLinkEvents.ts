/**
 * 로컬 폴더 연결의 이벤트 · 저장 키 이름. 값만 있는 모듈이라 첫 화면 (`useCatalogProjectFiles`) 과 lazy 연결
 * 모듈 (`projectDirectoryLink`) 이 같이 읽는다 — 첫 화면이 연결 모듈을 값으로 import 하면 그 전체가
 * initial 번들에 들어온다 (ADR-235 HC2).
 */
export const DIRECTORY_LINK_EVENT = "composition:directory-link";
export const DOCUMENT_PERSISTED_EVENT = "composition:document-persisted";
export const directoryLinkFlagKey = (projectId: string) =>
  `composition.dir-link.${projectId}`;
