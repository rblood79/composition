# ADR-044 · 패키지 이름과 빌드 대상 확인

[프로젝트 이름 변경](../completed/044-project-renaming-xstudio-to-composition.md)은 2026년 4월에 끝났다. 당시 대상이었던 두 WASM 패키지는 [단일 Rust 엔진](../completed/916-unified-rust-engine.md)으로 전환됐다.

| 대상                 | 현재 이름                  | 선언                                                                   |
| -------------------- | -------------------------- | ---------------------------------------------------------------------- |
| 저장소 루트          | `composition`              | [package.json](../../../package.json)                                  |
| 편집기와 Preview     | `@composition/builder`     | [apps/builder](../../../apps/builder/package.json)                     |
| 배포 런타임          | `@composition/publish`     | [apps/publish](../../../apps/publish/package.json)                     |
| 공용 모델과 컴포넌트 | `@composition/shared`      | [packages/shared](../../../packages/shared/package.json)               |
| 렌더링과 CSS 생성    | `@composition/rendering`   | [packages/rendering](../../../packages/rendering/package.json)         |
| 샘플 데이터          | `@composition/sample-data` | [packages/sample-data](../../../packages/sample-data/package.json)     |
| 업로드 엔진          | `@composition/upload`      | [packages/upload-engine](../../../packages/upload-engine/package.json) |
| 공용 설정            | `@composition/config`      | [packages/config](../../../packages/config/package.json)               |
| Rust 레이아웃 엔진   | `engine`                   | [packages/engine](../../../packages/engine/Cargo.toml)                 |

워크스페이스 범위는 [pnpm-workspace.yaml](../../../pnpm-workspace.yaml)에서 확인한다. Rust 엔진은 루트에서 `pnpm wasm:build:engine`으로 빌드한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/project-renaming-breakdown.md)
