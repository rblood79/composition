---
title: Use react-aria-* CSS Prefix
impact: CRITICAL
impactDescription: 일관된 네이밍, 충돌 방지, 유지보수 용이
tags: [style, css, react-aria, naming]
---

CSS 클래스명은 `react-aria-*` prefix를 사용합니다.

## Incorrect

```css
/* ❌ prefix 없는 클래스명 */
.Button {
}
.ComboBox {
}
.TextField {
}

/* ❌ 임의의 prefix */
.my-Button {
}
.custom-ComboBox {
}
```

```tsx
// ❌ prefix 없는 className
<Button className="Button" />
```

## Correct

```css
/* ✅ react-aria-* prefix 사용 */
.react-aria-Button {
}
/* variant · size 는 class 가 아니라 data 속성 (생성 CSS 가 내는 선택자) */
.react-aria-Button[data-variant="primary"] {
}

.react-aria-ComboBox {
}
.react-aria-TextField {
}
.react-aria-ToggleButton {
}
```

```tsx
// ✅ prefix 포함된 className
<Button className="react-aria-Button" data-variant="primary" />
<ComboBox className="react-aria-ComboBox" />
```
