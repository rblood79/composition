export const BLEND_MODE_OPTIONS: { value: string; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "darken", label: "Darken" },
  { value: "lighten", label: "Lighten" },
  { value: "color-dodge", label: "Color Dodge" },
  { value: "color-burn", label: "Color Burn" },
  { value: "hard-light", label: "Hard Light" },
  { value: "soft-light", label: "Soft Light" },
  { value: "difference", label: "Difference" },
  { value: "exclusion", label: "Exclusion" },
];

export const OVERFLOW_OPTIONS: { value: string; label: string }[] = [
  // "reset" 은 PropertySelect 가 onChange("") 로 변환 → inline overflow 키 삭제.
  //   "auto" 는 실제 CSS overflow 값(필요 시 스크롤)이라 reset 센티널로 겸용 불가 → 별도 항목.
  { value: "reset", label: "Reset" },
  { value: "visible", label: "Visible" },
  { value: "hidden", label: "Hidden" },
  { value: "scroll", label: "Scroll" },
  { value: "auto", label: "Auto" },
  { value: "clip", label: "Clip" },
];

// TODO: rem, em 단위는 차후 지원 예정
