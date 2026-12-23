# composition

**Visual Application Builder**

A visual application builder that lets you design UI while comparing Canvas and CSS side by side,  
powered by a high-performance Rust WASM layout engine.

- **Builder**: Real-time Canvas + CSS Compare Mode
- **Publish**: Runtime for deploying the apps you build
- **Engine**: Layout engine written in Rust and compiled to WebAssembly
- **Monorepo**: Built with pnpm workspaces + Turborepo

### Live Demo

→ [https://rblood79.github.io/composition/](https://rblood79.github.io/composition/)

### Tech Stack

- TypeScript / React 19
- Rust + WebAssembly (layout engine)
- pnpm workspace + Turborepo
- AI-agent friendly development environment (AGENTS.md, Claude, Codex, etc.)

> This is a personal project actively developed with AI coding agents.

## Quick Start

```bash
# 의존성 설치 (자동으로 catalog palette/CSS 생성 포함)
pnpm install

# 새로 받은 저장소에서 Rust 엔진을 WebAssembly로 빌드 (Rust와 wasm-pack 필요)
pnpm wasm:build:engine

# 개발 서버 실행
pnpm dev

# Turbo 로컬 캐시를 읽기만 하는 개발 서버
# upstream build 캐시를 새로 저장하지 않음
pnpm dev:lean

# 개발 서버 종료
# ✅ 올바른 방법: Ctrl+C 사용 (정상 종료)
# ❌ 잘못된 방법: Ctrl+Z 사용 금지 (프로세스가 계속 실행됨)

# 포트 충돌 발생 시 (이전 서버가 종료되지 않은 경우)
pnpm dev:kill  # 모든 dev 서버 종료
pnpm dev       # 재시작
```

### 다른 PC에서 작업한 내용 동기화 후

```bash
# Git pull 후
git pull

# 의존성 및 빌드 산출물 동기화
pnpm install  # catalog palette/CSS 자동 생성

# Rust 엔진이나 WASM 바인딩이 변경된 경우
pnpm wasm:build:engine
```

## Project Structure

```
composition/
├── apps/
│   ├── builder/        # 편집기와 Preview (@composition/builder)
│   └── publish/        # 배포 런타임 (@composition/publish)
├── packages/
│   ├── shared/         # 문서 모델, catalog 런타임, 공용 컴포넌트 (@composition/shared)
│   ├── rendering/      # 시각 규칙을 읽는 렌더링 코드와 CSS 생성기 (@composition/rendering)
│   ├── sample-data/    # 의존성 없는 샘플 행 생성기 (@composition/sample-data)
│   ├── upload-engine/  # 업로드할 때 지연 로드하는 전송 엔진 (@composition/upload)
│   ├── engine/         # Rust 레이아웃 엔진 (WebAssembly)
│   └── config/         # 공용 개발 설정 (@composition/config)
└── docs/               # 문서
```

## Commands

| Command                  | Description                                                                       |
| ------------------------ | --------------------------------------------------------------------------------- |
| `pnpm dev`               | Builder 개발 서버 실행; 필요한 upstream build만 준비하고 dev task는 캐시하지 않음 |
| `pnpm dev:lean`          | 로컬 Turbo 캐시를 read-only로 사용하는 개발 서버                                  |
| `pnpm dev:specs`         | `@composition/rendering` typecheck watch 실행 (Builder와 별도 터미널)             |
| `pnpm cache:clean`       | `.turbo/cache`만 명시적으로 삭제                                                  |
| `pnpm build`             | 프로덕션 빌드                                                                     |
| `pnpm type-check`        | 타입 검사                                                                         |
| `pnpm lint`              | 린트 실행                                                                         |
| `pnpm test`              | 테스트 실행                                                                       |
| `pnpm wasm:build:engine` | Rust 엔진 wasm 빌드 (산출물 gitignored, Rust+wasm-pack 필요)                      |

### 개발 모드와 캐시 운용

`pnpm dev`는 `@composition/builder`를 대상으로 Turbo의 `dev` task graph를
실행합니다. Builder의 dev task는 persistent이며 캐시하지 않고, 필요한
upstream package의 `build`만 먼저 실행합니다. 이전 명령의
`build --filter=...^@composition/builder`는 Turbo filter 문법상 dependents-only라
Builder 의존성을 준비하지 못하므로 사용하지 않습니다.

`packages/rendering` 소스를 수정하면서 watch하려면 두 터미널을 사용합니다.

```bash
# 터미널 1
pnpm dev:specs

# 터미널 2
pnpm -F @composition/builder dev
```

catalog의 palette/CSS 생성 입력을 바꾼 경우에는 watch만으로 생성 단계가
실행되지 않으므로 다음을 먼저 실행한 뒤 Builder를 재시작합니다.

```bash
pnpm build:specs
pnpm -F @composition/builder dev
```

Turbo 캐시는 기본 개발 모드에서 upstream build 결과를 재사용합니다. 새 캐시
기록을 막고 확인하려면 `pnpm dev:lean`을 사용하세요. 이 모드는 캐시 miss가
발생해도 결과를 저장하지 않으므로 서버를 다시 시작할 때 빌드 시간이 늘 수
있습니다.

정상적인 개발에서는 Vite의 `node_modules/.vite` 캐시를 유지하는 편이
빠릅니다. 의존성 pre-bundle이 오래되었거나 잘못되었을 때만 다음처럼
`--force`로 재생성합니다.

```bash
pnpm -F @composition/builder dev -- --force
```

Turbo 캐시가 과도하게 커졌을 때는 개발 서버를 종료한 뒤 `.turbo/cache`만
정리합니다. 이 명령은 전체 `node_modules`나 pnpm store는 삭제하지 않습니다.

```bash
pnpm cache:clean
pnpm dev
```

관련 공식 문서: [Turbo filtering](https://turborepo.dev/docs/crafting-your-repository/running-tasks),
[Turbo caching](https://turborepo.dev/docs/crafting-your-repository/caching),
[Vite dependency pre-bundling](https://vite.dev/guide/dep-pre-bundling.html),
[pnpm filtering](https://pnpm.io/filtering)

## Canvas ↔ CSS 비교 (Compare Mode)

Builder 헤더의 Compare Mode 버튼 (`Compare Mode (Preview + Skia)`) 을 켜면 CSS 화면
(Preview iframe, 왼쪽 라벨 「CSS」) 과 Canvas 화면 (Skia, 오른쪽 라벨 「Canvas」) 이 같은
자리에 겹쳐 표시됩니다. 두 화면은 페이지 크기 · 위치 · 줌이 같고, 가운데 손잡이를 좌우로
밀면 경계 왼쪽은 CSS, 오른쪽은 Canvas 가 보입니다.

- 손잡이를 비교할 요소 위로 옮기면 같은 요소의 CSS 와 Canvas 결과가 맞닿아 보여 어긋남을 바로 찾을 수 있습니다.
- 방향키로 조금씩, `Home` 으로 Canvas 전체, `End` 로 CSS 전체를 봅니다. 경계 위치는 브라우저에 저장됩니다.
- 휠 이동 · `Shift`+휠 가로 이동 · `Cmd/Ctrl`+휠 줌은 두 화면에서 똑같이 동작합니다.
- 클릭은 보이는 쪽 화면이 받습니다 (가려진 영역은 클릭도 받지 않음).

## Documentation

- [문서 목차](docs/README.md) · [설계 결정](docs/adr/README.md)
- [변경 이력](docs/changelog/README.md)
