/** ADR-355 — made-up name parts every industry draws from (index for index the same in both languages). */
import type { SampleText } from "../types";

const pairs = (en: string, ko: string): readonly SampleText[] => {
  const [left, right] = [en.split(" "), ko.split(" ")];
  if (left.length !== right.length) throw new Error("SAMPLE_NAMES_UNEVEN");
  return left.map((value, index) => [value, right[index]!]);
};
export const FAMILY_NAMES = pairs(
  "Kim Lee Park Choi Jung Kang Cho Yoon Jang Lim Han Oh Seo Shin Kwon Hwang Ahn Song Ryu Hong",
  "김 이 박 최 정 강 조 윤 장 임 한 오 서 신 권 황 안 송 류 홍",
);
export const GIVEN_NAMES = pairs(
  "Minjun Seojun Doyun Yejun Siwoo Hajun Jiho Juwon Jihoon Junwoo Hyunwoo Geonwoo Woojin Seonwoo Yeonwoo Taeyang Jaeyoon Sungmin Donghyun Seungho Seoyeon Seoyun Jiwoo Haeun Subin Jimin Chaewon Sua Jiyu Yuna Eunseo Dahye Hyejin Sohee Yerin Nayeon Bomi Garam Areum Sujin",
  "민준 서준 도윤 예준 시우 하준 지호 주원 지훈 준우 현우 건우 우진 선우 연우 태양 재윤 성민 동현 승호 서연 서윤 지우 하은 수빈 지민 채원 수아 지유 유나 은서 다혜 혜진 소희 예린 나연 보미 가람 아름 수진",
);
/** Coined words, not companies: joined with a line of business (「Raondel Precision」). */
export const COMPANY_WORDS = pairs(
  "Raondel Mirnex Seonvia Dodamrik Haeyul Nurivel Taerion Barunel Onsaebit Gyeolmaru Sollaris Dongnaru Arinex Hwandel Yeoulim Byeolmoa Cheongdarin Eunsolvia Geurimel Hanuldan Ieumtra Jaeumvi Kkotdaram Leorin Moadelta Nabiyon Orumel Pureunix Ruvion Saeronik Teobit Urimtra Vianuri Wondarim Yangjimel Zenaru Chorongix Daonvel Garonix Hyegwang",
  "라온델 미르넥 세온비아 도담릭 해율 누리벨 태리온 바루넬 온새빛 결마루 솔라리스 동나루 아리넥스 환델 여울림 별모아 청다린 은솔비아 그리멜 하늘단 이음트라 자음비 꽃다람 레오린 모아델타 나비온 오르멜 푸르닉스 루비온 새로닉 터빛 우림트라 비아누리 원다림 양지멜 제나루 초롱익스 다온벨 가로닉스 혜광",
);
export const CONTACT_TITLES: readonly SampleText[] = [
  ["Sales manager", "영업 과장"],
  ["Account representative", "거래 담당"],
  ["Director", "이사"],
  ["Quality manager", "품질 팀장"],
  ["Logistics coordinator", "물류 담당"],
];
/** A country's areas: code (`partners.country`) → name and a point in it. */
export const COUNTRY_REGIONS: Readonly<
  Record<
    string,
    readonly {
      readonly name: SampleText;
      readonly latitude: number;
      readonly longitude: number;
    }[]
  >
> = {
  "410": [
    { name: ["Korea North", "한국 북부"], latitude: 37.55, longitude: 127.1 },
    { name: ["Korea Central", "한국 중부"], latitude: 36.5, longitude: 127.5 },
    { name: ["Korea East", "한국 동부"], latitude: 35.8, longitude: 128.8 },
    { name: ["Korea West", "한국 서부"], latitude: 35.3, longitude: 126.9 },
  ],
  "392": [
    { name: ["Japan East", "일본 동부"], latitude: 35.9, longitude: 139.4 },
    { name: ["Japan West", "일본 서부"], latitude: 34.8, longitude: 135.4 },
  ],
  "704": [
    { name: ["Vietnam North", "베트남 북부"], latitude: 21, longitude: 105.9 },
    {
      name: ["Vietnam South", "베트남 남부"],
      latitude: 10.9,
      longitude: 106.7,
    },
  ],
  "276": [
    { name: ["Germany South", "독일 남부"], latitude: 48.6, longitude: 10.9 },
    { name: ["Germany West", "독일 서부"], latitude: 51.2, longitude: 7.3 },
  ],
  "840": [
    { name: ["US Midwest", "미국 중서부"], latitude: 41.6, longitude: -87.9 },
    { name: ["US South", "미국 남부"], latitude: 32.6, longitude: -97.1 },
  ],
};
