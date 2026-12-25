/** ADR-248: 공용 catalog runtime 구현. */
// (Builder 쪽에서 catalog DOM 을 그리는 길은 이 모듈이다 — DOM family 전체가 같이 온다: ADR-353 결정 3.)
import "../../../../../packages/shared/src/catalog/runtime/domFullInstall";

export * from "../../../../../packages/shared/src/catalog/runtime/domBinding";
