import type { SupportedLocale } from "../../../../i18n/types";

/** English names come from preset metadata. Authored table names never go through this lookup. */
const koreanNames: Readonly<Record<string, string>> = {
  "users-auth": "사용자 및 인증",
  people: "인물",
  organization: "조직",
  ecommerce: "전자상거래",
  content: "콘텐츠",
  finance: "금융",
  media: "미디어",
  manufacturing: "제조",
  system: "시스템",
  users: "사용자",
  roles: "역할",
  permissions: "권한",
  invitations: "초대",
  profiles: "프로필",
  contacts: "연락처",
  employees: "직원",
  transactions: "거래",
  paymentCards: "결제 카드",
  invoices: "청구서",
  images: "이미지",
  products: "상품",
  categories: "카테고리",
  orders: "주문",
  carts: "장바구니",
  reviews: "리뷰",
  organizations: "조직",
  departments: "부서",
  projects: "프로젝트",
  engines: "엔진",
  components: "구성품",
  auditLogs: "감사 로그",
  projectMemberships: "프로젝트 구성원",
  posts: "게시물",
  comments: "댓글",
  todos: "할 일",
  recipes: "레시피",
  quotes: "인용문",
};

export function presetName(
  item: { id: string; name: string },
  locale: SupportedLocale | undefined,
): string {
  return locale === "ko-KR" ? (koreanNames[item.id] ?? item.name) : item.name;
}
