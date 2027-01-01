/**
 * 샘플 행 생성기의 낱말 풀 (`presetData.*`) — AI 표 만들기가 `resolveSampleLocale` 로 읽는다. lazy 표면이라
 * 이 표도 initial 번들 밖에 둔다 (2026-09-16 — 메인 i18n 카탈로그에 실렸을 때 Builder initial 상한 +2,116 B 초과).
 * 만든 순간 사용자 데이터로 굳고 다시 번역하지 않는다.
 */

import { getStoredLocale } from "../../../../i18n/locales";
import type { SupportedLocale } from "../../../../i18n/types";

const POOLS: Readonly<
  Record<SupportedLocale, Readonly<Record<string, string>>>
> = {
  "ko-KR": {
    companies:
      "테크노베이션, 디지털솔루션, 스마트시스템즈, 퓨처테크, 이노베이션랩, 클라우드웍스, 데이터인사이트, 넥스트제너레이션, 글로벌소프트, 크리에이티브스튜디오",
    jobTitles:
      "프론트엔드 개발자, 백엔드 개발자, 풀스택 개발자, 데이터 엔지니어, DevOps 엔지니어, UI/UX 디자이너, 프로젝트 매니저, 제품 관리자, QA 엔지니어, 시스템 아키텍트",
    lastNames: "김, 이, 박, 최, 정, 강, 조, 윤, 장, 임",
    firstNames: "민준, 서준, 예준, 도윤, 시우, 서연, 서윤, 지우, 하은, 수빈",
    nameOrder: "family-first",
    industries: "IT 서비스, 제조, 금융, 교육, 헬스케어, 컨설팅, 미디어",
    departments:
      "연구개발, 영업, 인사, 재무, 고객지원, 제품관리, 디자인, 품질관리",
    userStatuses: "활성, 초대중, 휴면, 중지",
    jobLevels: "주니어, 미들, 시니어, 리드, 디렉터",
    projectStatuses: "준비, 진행중, 보류, 완료",
    productCategories: "전자기기, 의류, 식품, 가구, 스포츠, 도서, 화장품",
    orderStatuses: "대기, 처리중, 배송중, 완료, 취소",
    roleNames: "관리자, 편집자, 뷰어, 게스트, 슈퍼관리자",
    roleDescriptions:
      "전체 관리 권한, 콘텐츠 편집 가능, 읽기 전용, 제한된 접근, 최고 권한",
    permissionNames:
      "사용자 보기, 사용자 관리, 프로젝트 보기, 프로젝트 편집, 설정 관리",
    permissionDescriptions:
      "사용자 목록 조회, 사용자 생성/수정/삭제, 프로젝트 조회, 프로젝트 수정, 시스템 설정 변경",
    plans: "무료, 프로, 엔터프라이즈",
    cityName: "서울시",
    districts: "강남구, 서초구, 마포구, 송파구",
    engineStatuses: "설계, 제작, 테스트, 양산, 단종",
    manufacturers: "현대모비스, LG전자, 삼성SDI, 만도, 한온시스템",
    suppliers: "현대위아, 대원강업, 세원정공, 화신, 동희오토",
    partStatuses: "정상, 단종, 검토중, 승인대기",
    auditActions: "생성, 수정, 삭제, 권한 변경, 로그인",
    localeId: "ko",
    firstNamesMale:
      "민준, 서준, 예준, 도윤, 시우, 하준, 주원, 지호, 준우, 건우",
    firstNamesFemale:
      "서연, 서윤, 지우, 하은, 수빈, 지민, 하윤, 채원, 지아, 유나",
    streets:
      "테헤란로, 강남대로, 올림픽로, 세종대로, 한강대로, 마포대로, 동작대로, 양재대로",
    cities: "서울시, 부산시, 인천시, 대구시, 대전시, 광주시, 수원시, 성남시",
    regions: "서울, 경기, 부산, 인천, 대구, 대전, 광주, 강원",
    country: "대한민국",
    postcodeFormat: "#####",
    phoneFormat: "02-####-####",
    cellFormat: "010-####-####",
    timezones: "+9:00",
    words:
      "바다, 하늘, 나무, 구름, 강, 산, 별, 바람, 꽃, 도시, 아침, 저녁, 여행, 기록, 이야기, 시간, 공간, 빛, 소리, 길",
    productAdjectives:
      "프리미엄, 슬림, 클래식, 에코, 스마트, 컴팩트, 데일리, 프로",
    productMaterials: "스틸, 우드, 코튼, 가죽, 세라믹, 알루미늄, 린넨, 유리",
    productNouns: "의자, 램프, 키보드, 텀블러, 백팩, 스피커, 노트, 시계",
    brands:
      "모던하우스, 라이프온, 그린랩, 스튜디오K, 노바, 오리온, 제니스, 픽셀",
    availabilityStatuses: "재고 있음, 재고 부족, 품절",
    reviewComments:
      "기대 이상이에요!, 설명대로 잘 동작합니다., 배송이 빨랐어요., 가성비가 좋습니다., 다시 구매할 의향 있어요., 포장이 아쉬웠습니다., 색상이 사진과 조금 달라요.",
    cuisines: "한식, 일식, 중식, 이탈리안, 멕시칸, 인도, 태국, 프렌치",
    mealTypes: "아침, 점심, 저녁, 간식, 브런치",
    dishes:
      "비빔밥, 김치찌개, 파스타, 타코, 라멘, 커리, 불고기, 리조또, 잡채, 떡볶이",
    difficulties: "쉬움, 보통, 어려움",
    currency: "KRW",
    merchants:
      "카페 모카, 마트 24, 서점 페이지, 주유소 하이, 편의점 CU, 배달의집, 지하철 교통, 온라인몰 스토어",
    transactionCategories: "식비, 교통, 쇼핑, 공과금, 문화, 의료, 교육, 여행",
    transactionTypes: "출금, 입금, 환불",
    tags: "신규, 인기, 세일, 추천, 한정, 베스트",
    todoTasks:
      "보고서 작성, 고객 미팅 준비, PR 리뷰, 스프린트 계획, 디자인 검토, 배포 확인, 문서 갱신, 예산 정리, 인터뷰 일정 조율, 회의록 공유",
    priorities: "낮음, 보통, 높음",
    quotes:
      "단순함은 궁극의 정교함이다., 계속 갈망하라 여전히 우직하게., 시작이 반이다., 천 리 길도 한 걸음부터., 배움에는 끝이 없다., 오늘 할 수 있는 일을 내일로 미루지 마라., 실패는 성공의 어머니다., 아는 것이 힘이다.",
    quoteAuthors:
      "레오나르도 다빈치, 스티브 잡스, 아리스토텔레스, 노자, 공자, 벤저민 프랭클린, 토머스 에디슨, 프랜시스 베이컨",
    colorNames: "빨강, 파랑, 초록, 노랑, 보라, 주황, 회색, 검정",
  },
  "en-US": {
    companies:
      "Technovation, Digital Solutions, Smart Systems, Futuretech, Innovation Lab, Cloudworks, Data Insight, Next Generation, Global Soft, Creative Studio",
    jobTitles:
      "Frontend Developer, Backend Developer, Full-stack Developer, Data Engineer, DevOps Engineer, UI/UX Designer, Project Manager, Product Manager, QA Engineer, Systems Architect",
    lastNames:
      "Smith, Johnson, Williams, Brown, Jones, Garcia, Miller, Davis, Wilson, Moore",
    firstNames:
      "James, Olivia, Noah, Emma, Liam, Ava, Lucas, Mia, Ethan, Sofia",
    nameOrder: "given-first",
    industries:
      "IT Services, Manufacturing, Finance, Education, Healthcare, Consulting, Media",
    departments:
      "R&D, Sales, People, Finance, Customer Support, Product, Design, Quality",
    userStatuses: "Active, Invited, Dormant, Suspended",
    jobLevels: "Junior, Mid, Senior, Lead, Director",
    projectStatuses: "Planned, In progress, On hold, Done",
    productCategories:
      "Electronics, Apparel, Food, Furniture, Sports, Books, Beauty",
    orderStatuses: "Pending, Processing, Shipping, Delivered, Cancelled",
    roleNames: "Administrator, Editor, Viewer, Guest, Super administrator",
    roleDescriptions:
      "Full administrative rights, Can edit content, Read only, Limited access, Highest privileges",
    permissionNames:
      "View users, Manage users, View projects, Edit projects, Manage settings",
    permissionDescriptions:
      "Browse the user list, Create, edit and delete users, Browse projects, Edit projects, Change system settings",
    plans: "Free, Pro, Enterprise",
    cityName: "Springfield",
    districts: "North District, South District, East District, West District",
    engineStatuses: "Design, Build, Testing, Production, Discontinued",
    manufacturers:
      "Apex Components, Northline Electric, Cellworks, Mando Systems, Thermalcore",
    suppliers:
      "Wia Industrial, Daewon Spring, Sewon Precision, Hwashin Metal, Donghee Auto",
    partStatuses: "Normal, Discontinued, Under review, Awaiting approval",
    auditActions: "Create, Update, Delete, Permission change, Sign-in",
    localeId: "en",
    firstNamesMale:
      "James, Liam, Noah, Ethan, Lucas, Owen, Henry, Leo, Jack, Daniel",
    firstNamesFemale:
      "Emma, Olivia, Ava, Mia, Chloe, Zoe, Lily, Grace, Ella, Sophia",
    streets:
      "Main St, Oak Ave, Pine Rd, Maple Dr, Cedar Ln, Elm St, Lake View Rd, Park Ave",
    cities:
      "Springfield, Riverside, Fairview, Franklin, Clinton, Madison, Georgetown, Salem",
    regions: "CA, NY, TX, WA, IL, MA, CO, OR",
    country: "United States",
    postcodeFormat: "#####",
    phoneFormat: "(###) ###-####",
    cellFormat: "###-###-####",
    timezones: "-8:00, -7:00, -6:00, -5:00, +0:00, +1:00, +9:00",
    words:
      "lorem, ipsum, dolor, sit, amet, consectetur, adipiscing, elit, sed, do, eiusmod, tempor, incididunt, ut, labore, et, dolore, magna, aliqua, enim",
    productAdjectives:
      "Small, Ergonomic, Rustic, Sleek, Handmade, Modern, Compact, Premium",
    productMaterials:
      "Steel, Wooden, Cotton, Leather, Ceramic, Aluminum, Linen, Glass",
    productNouns:
      "Chair, Lamp, Keyboard, Bottle, Backpack, Speaker, Notebook, Watch",
    brands: "Apex, Nimbus, Orion, Vertex, Zenith, Lumen, Pixel, Cascade",
    availabilityStatuses: "In Stock, Low Stock, Out of Stock",
    reviewComments:
      "Exceeded expectations!, Works exactly as described., Shipping was fast., Great value for the price., Would buy again., Packaging could be better., Color differs slightly from the photo.",
    cuisines:
      "Korean, Italian, Mexican, Japanese, Indian, Thai, French, Chinese",
    mealTypes: "Breakfast, Lunch, Dinner, Snack, Brunch",
    dishes:
      "Bibimbap, Kimchi Stew, Pasta, Tacos, Ramen, Curry, Bulgogi, Risotto, Japchae, Tteokbokki",
    difficulties: "Easy, Medium, Hard",
    currency: "USD",
    merchants:
      "Coffee House, Grocery Mart, Book Store, Gas Station, Corner Shop, Food Delivery, Metro Transit, Online Store",
    transactionCategories:
      "Food, Transport, Shopping, Bills, Entertainment, Health, Education, Travel",
    transactionTypes: "debit, credit, refund",
    tags: "new, popular, sale, featured, limited, bestseller",
    todoTasks:
      "Write report, Prepare client meeting, Review PR, Plan sprint, Design review, Verify deployment, Update docs, Reconcile budget, Schedule interviews, Share meeting notes",
    priorities: "low, medium, high",
    quotes:
      "Simplicity is the ultimate sophistication., Stay hungry; stay foolish., Well begun is half done., A journey of a thousand miles begins with a single step., There is no end to learning., Never put off till tomorrow what you can do today., Failure is the mother of success., Knowledge is power.",
    quoteAuthors:
      "Leonardo da Vinci, Steve Jobs, Aristotle, Laozi, Confucius, Benjamin Franklin, Thomas Edison, Francis Bacon",
    colorNames: "Red, Blue, Green, Yellow, Purple, Orange, Gray, Black",
  },
};

/** 저장된 locale 의 해소기 — 없는 키는 키 그대로 (`resolveSampleLocale` 이 그때 자기 기본 풀을 쓴다). */
export function presetTranslateFromStoredLocale(): (key: string) => string {
  const pools = POOLS[getStoredLocale()];
  return (key) => pools[key.replace(/^presetData\./, "")] ?? key;
}
