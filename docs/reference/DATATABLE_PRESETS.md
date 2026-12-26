# 데이터 테이블 프리셋

프리셋으로 새 테이블의 열과 샘플 행을 한 번에 만든다. 예를 들어 상품 목록에는 **전자상거래 → 상품**을, 상하 관계가 있는 조직도에는 **인물 → 직원**을 고른다. 열만 필요하면 **행 수**를 `0`으로 설정한다.

## 테이블 만들기

1. **데이터 → 테이블**에서 목록 머리글의 **+ 새 테이블**을 누른다.
2. **시작 방법 → 프리셋**에서 카드를 고른다. **테이블 이름**을 비워 두면 현재 언어의 프리셋 이름을 사용한다.
3. **스키마**에서 열 키, 자료형, 표시 이름을 확인한다. `*`는 필수 열이다. 아래 생성 조건을 조정한다.
4. **생성**을 누르면 테이블 편집기가 열린다. 결과는 직접 편집할 수 있는 프로젝트 데이터로 저장된다. 컴포넌트 연결 화면에서 생성기를 연 경우에는 대상 이름을 확인하고 **만들고 연결**을 누른다.

| 생성 조건          | 동작                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 행 수              | 0~1,000행. 다른 프리셋을 선택하면 해당 프리셋의 기본 행 수로 바뀐다.                                                                                               |
| 빈 값 %            | 0~90%, 기본 0%. 필수가 아닌 열의 값을 지정한 확률로 `null`로 만든다. 열 자체에 빈 값 비율이 있으면 그 값이 우선한다. 예를 들어 연락처의 `company`는 20%다.         |
| 시드               | 비워 두면 무작위로 생성한다. 같은 난수 순서를 쓰려면 같은 시드를 넣는다. 생성 결과를 비교할 때는 프리셋, 언어, 빈 값 비율, 날짜와 시각에 의존하는 필드도 확인한다. |
| 개발용 최악 데이터 | 개발 빌드에서만 선택할 수 있다. 긴 문자열, 빈 목록, 빠진 값 등을 넣어 화면이 깨지는지 확인한다.                                                                    |

예를 들어 **사용자**를 10행, 빈 값 30%, 시드 `demo`로 만들면 필수 열 `id`, `name`, `email`은 채워진다. `phone` 등 선택 열의 빈 칸 수는 확률에 따라 달라진다.

### 만들면서 컴포넌트에 연결하기

컴포넌트에서 **만들고 연결**을 누르면 [테이블 생성과 연결](../../apps/builder/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts)이 한 번에 기록된다. 실행 취소 한 번으로 새 테이블과 연결 변경을 함께 되돌린다. 생성기를 연 뒤 대상 컴포넌트를 삭제했거나 연결이 바뀌었다면 대상부터 다시 선택한다.

- **Table**에 처음 연결하면 기존 열이 새 스키마의 열로 교체된다. 이미 연결된 Table은 [기존 열을 유지](../../apps/builder/src/builder/panels/datatable/utils/quickConnectPlan.ts)하고 새 스키마에서 찾지 못한 열 키를 표시한다. 새 테이블의 열을 그대로 쓰려면 **새 스키마로 컬럼 교체**를 선택한다.
- **Gantt**나 **EventCalendar**에서 **조직 → 프로젝트**를 선택하면 `name`, `startDate`, `endDate`가 제목, 시작일, 종료일에 연결된다. **Timeline**은 제목과 시작일을 사용한다. [자동 연결 규칙](../../apps/builder/src/builder/panels/datatable/usage/presetQuickConnectRoles.ts)은 열 키와 자료형을 함께 검사한다. 예를 들어 `status`를 색으로 자동 연결하지 않는다.

### API 응답을 테이블로 쓰려면

프리셋은 서버를 호출하지 않고 샘플 행을 만든다. 서버의 데이터를 가져오려면 **시작 방법 → API 에서 → 계속**을 선택한다. [API 편집기](../../apps/builder/src/builder/panels/datatable/editors/ApiEndpointEditor.tsx#L1138)에서 요청을 실행한 뒤 응답의 **스키마** 탭에서 행 배열이 있는 **데이터 경로**와 열을 확인하고 **테이블로 저장**을 누른다.

컴포넌트 연결 화면에서 **API 에서 → 연결 없이 계속**을 선택하면 새 테이블이 컴포넌트에 자동으로 연결되지 않는다. 테이블을 저장한 뒤 해당 컴포넌트에서 연결할 테이블을 선택한다.

## 프리셋별 기본값과 주요 열

[프리셋 목록](../../apps/builder/src/builder/panels/datatable/presets/dataTablePresets.ts)은 9개 분류에 28개다. 모든 프리셋에 필수 열 `id`가 있다. 아래 표에는 용도를 고를 때 참고할 열을 골랐다. 프리셋 이름을 누르면 전체 열과 생성 규칙을 볼 수 있다.

| 분류           | 프리셋                                                                                                  | ID                   | 기본 행 수 | 주요 열                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------- | -------------------- | ---------: | ------------------------------------------------------- |
| 사용자 및 인증 | [사용자](../../apps/builder/src/builder/panels/datatable/presets/catalog/usersAuth.ts#L9)               | `users`              |         10 | `name`, `email`, `avatar`, `role`, `status`             |
| 사용자 및 인증 | [역할](../../apps/builder/src/builder/panels/datatable/presets/catalog/usersAuth.ts#L58)                | `roles`              |          5 | `name`, `scope`, `permissionIds`                        |
| 사용자 및 인증 | [권한](../../apps/builder/src/builder/panels/datatable/presets/catalog/usersAuth.ts#L94)                | `permissions`        |         10 | `name`, `description`, `category`                       |
| 사용자 및 인증 | [초대](../../apps/builder/src/builder/panels/datatable/presets/catalog/usersAuth.ts#L122)               | `invitations`        |          5 | `email`, `roleId`, `status`, `expiresAt`                |
| 인물           | [프로필](../../apps/builder/src/builder/panels/datatable/presets/catalog/people.ts#L13)                 | `profiles`           |         10 | `fullName`, `picture`, `birthDate`, `age`, `city`       |
| 인물           | [연락처](../../apps/builder/src/builder/panels/datatable/presets/catalog/people.ts#L89)                 | `contacts`           |         15 | `name`, `company`, `phone`, `tags`, `favorite`          |
| 인물           | [직원](../../apps/builder/src/builder/panels/datatable/presets/catalog/people.ts#L144)                  | `employees`          |         20 | `name`, `department`, `managerId`, `salary`             |
| 조직           | [조직](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L11)             | `organizations`      |          5 | `name`, `industry`, `domain`, `plan`                    |
| 조직           | [부서](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L35)             | `departments`        |          8 | `organizationId`, `name`, `managerUserId`               |
| 조직           | [프로젝트](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L61)         | `projects`           |         10 | `name`, `startDate`, `endDate`, `budget`                |
| 전자상거래     | [상품](../../apps/builder/src/builder/panels/datatable/presets/catalog/ecommerce.ts#L15)                | `products`           |         20 | `title`, `sku`, `price`, `stock`, `thumbnail`           |
| 전자상거래     | [카테고리](../../apps/builder/src/builder/panels/datatable/presets/catalog/ecommerce.ts#L125)           | `categories`         |         10 | `name`, `slug`, `parentId`, `order`                     |
| 전자상거래     | [주문](../../apps/builder/src/builder/panels/datatable/presets/catalog/ecommerce.ts#L167)               | `orders`             |         15 | `userId`, `items`, `total`, `status`                    |
| 전자상거래     | [장바구니](../../apps/builder/src/builder/panels/datatable/presets/catalog/ecommerce.ts#L205)           | `carts`              |         10 | `products`, `total`, `discountedTotal`, `totalQuantity` |
| 전자상거래     | [리뷰](../../apps/builder/src/builder/panels/datatable/presets/catalog/ecommerce.ts#L296)               | `reviews`            |         20 | `productId`, `rating`, `comment`, `reviewerName`        |
| 콘텐츠         | [게시물](../../apps/builder/src/builder/panels/datatable/presets/catalog/content.ts#L15)                | `posts`              |         15 | `title`, `body`, `tags`, `coverImage`, `views`          |
| 콘텐츠         | [댓글](../../apps/builder/src/builder/panels/datatable/presets/catalog/content.ts#L65)                  | `comments`           |         20 | `postId`, `body`, `user`, `likes`                       |
| 콘텐츠         | [할 일](../../apps/builder/src/builder/panels/datatable/presets/catalog/content.ts#L100)                | `todos`              |         15 | `todo`, `completed`, `priority`, `dueDate`              |
| 콘텐츠         | [레시피](../../apps/builder/src/builder/panels/datatable/presets/catalog/content.ts#L141)               | `recipes`            |         10 | `name`, `ingredients`, `instructions`, `image`          |
| 콘텐츠         | [인용문](../../apps/builder/src/builder/panels/datatable/presets/catalog/content.ts#L222)               | `quotes`             |          8 | `quote`, `author`, `tags`                               |
| 금융           | [거래](../../apps/builder/src/builder/panels/datatable/presets/catalog/finance.ts#L10)                  | `transactions`       |         25 | `amount`, `currency`, `balanceAfter`, `transactedAt`    |
| 금융           | [결제 카드](../../apps/builder/src/builder/panels/datatable/presets/catalog/finance.ts#L66)             | `paymentCards`       |          8 | `cardholder`, `cardType`, `cardNumberMasked`, `expiry`  |
| 금융           | [청구서](../../apps/builder/src/builder/panels/datatable/presets/catalog/finance.ts#L109)               | `invoices`           |         12 | `customer`, `items`, `tax`, `total`, `dueDate`          |
| 미디어         | [이미지](../../apps/builder/src/builder/panels/datatable/presets/catalog/finance.ts#L202)               | `images`             |         12 | `url`, `thumbnail`, `width`, `height`, `dominantColor`  |
| 제조           | [엔진](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L123)            | `engines`            |          5 | `name`, `code`, `version`, `specifications`             |
| 제조           | [구성품](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L185)          | `components`         |         20 | `name`, `engineId`, `parentId`, `quantity`, `cost`      |
| 시스템         | [감사 로그](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L239)       | `auditLogs`          |         20 | `actorUserId`, `entityType`, `action`, `timestamp`      |
| 시스템         | [프로젝트 구성원](../../apps/builder/src/builder/panels/datatable/presets/catalog/organization.ts#L271) | `projectMemberships` |         15 | `projectId`, `userId`, `roleId`, `allocation`           |

## 계층을 보여 주는 프리셋

세 프리셋은 부모 열이 같은 테이블의 `id`를 가리키도록 [계층 관계를 선언한다](../../apps/builder/src/builder/panels/datatable/utils/hierarchyDeclaration.ts#L179). 생성 전 스키마에서 문자열로 표시되는 부모 열은 생성 시 `reference` 열이 된다. 부모 값이 `null`인 행이 최상위에 놓인다.

| 프리셋   | 부모 열     | 관계 종류               | 첫 하위 행이 생기는 최소 행 수 |
| -------- | ----------- | ----------------------- | -----------------------------: |
| 직원     | `managerId` | 소속 (`membership`)     |                              2 |
| 카테고리 | `parentId`  | 분류 (`classification`) |                              5 |
| 구성품   | `parentId`  | 포함 (`containment`)    |                              7 |

표의 최소 행 수는 빈 값 0%로 일반 샘플을 만들 때의 기준이다. 예를 들어 **카테고리**를 5행으로 만들면 1~4행이 최상위에 놓이고 5행의 `parentId`가 1행의 `id`를 가리킨다. 계층을 확인하려면 이 테이블을 Tree에 연결하고 첫 항목을 펼친다.

[빠른 연결](../../apps/builder/src/builder/panels/datatable/usage/presetQuickConnectRoles.ts)은 Table·Tree·SideNav·Cascader·Gantt에서 테이블에 선언된 첫 계층을 부모 역할에 연결한다. 열 이름만 `parentId`로 정하면 관계가 생기지 않는다. 계층 선언이 없으면 배열형 `children` 열을 찾는다. 자세한 계약은 [ADR-351](../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md)을 따른다.

## 스키마와 샘플 행이 만들어지는 과정

1. [열 정의](../../apps/builder/src/builder/panels/datatable/presets/catalog/column.ts)의 `col`로 열 키, 자료형, 표시 이름의 번역 키, 생성 규칙을 함께 지정한다. `email`, `image`, `url`은 `string` 자료형에 표시 형식을 더한다. [definePreset](../../apps/builder/src/builder/panels/datatable/presets/types.ts#L147)은 같은 열 정의에서 스키마와 행 생성기를 만든다.
2. [테이블 생성기](../../apps/builder/src/builder/panels/datatable/editors/DataTableCreator.tsx#L496)는 `generateSampleData(count, t, options)`로 행을 만들고 `resolvePresetSchema`로 열 이름을 번역한다. [카드 이름](../../apps/builder/src/builder/panels/datatable/presets/presetNames.ts)과 [설명·열 이름·샘플 문구](../../apps/builder/src/builder/panels/datatable/presets/presetStrings.ts)는 Builder 언어를 따른다. 생성 후 언어를 바꿔도 저장한 테이블 이름, 열 이름, 행은 다시 번역되지 않는다.
3. [샘플 생성기](../../packages/sample-data/src/rules.ts#L484)는 열 순서대로 값을 만든다. 계산식은 같은 행에서 먼저 만든 열의 값을 읽을 수 있다. `blankRate`는 화면의 백분율을 100으로 나눈 값이다. 실제 사용한 시드도 필요하면 `generateSample(count, t, options)`의 `{ rows, seed }`를 사용한다. 날짜 기준과 재현 조건은 [ADR-220](../adr/completed/220-sample-data-package-and-rename.md)에 설명돼 있다.
4. 일반 생성 시 [createDataTable](../../apps/builder/src/builder/stores/utils/dataActions.ts#L210)이 새 테이블 ID를 계층 참조에 채우고 스키마와 샘플 행을 `create_collection` 한 번으로 기록한다. `mockData`가 초기 행이 되고 `useMockData: true`는 직접 편집하는 `manual` 소스로 저장된다.
