// ===== Core Token Types (DB Schema Compatible) =====
export type TokenType = 'color' | 'typography' | 'spacing' | 'shadow' | 'border' | 'radius' | 'font' | 'size' | 'motion' | 'other';
export type DesignTokenScope = 'raw' | 'semantic';

// ===== Color Value Types =====
export interface ColorValueHSL {
  h: number;  // hue: 0-360
  s: number;  // saturation: 0-100
  l: number;  // lightness: 0-100
  a: number;  // alpha: 0-1
}

export interface ColorValueRGB {
  r: number;  // red: 0-255
  g: number;  // green: 0-255
  b: number;  // blue: 0-255
  a: number;  // alpha: 0-1
}

export type ColorValue = ColorValueHSL | ColorValueRGB | string;  // HEX string like "#ff0000"

// ===== Typography Value Type =====
export interface TypographyValue {
  fontFamily: string;
  fontSize: string;
  fontWeight: number;         // 100-900
  lineHeight: number;         // positive number
  letterSpacing?: string;
}

// ===== Shadow Value Type =====
export interface ShadowValue {
  offsetX: string;
  offsetY: string;
  blur: string;
  spread: string;
  color: string | ColorValue;
}

// ===== Border Value Type =====
export interface BorderValue {
  width: string;
  style: 'solid' | 'dashed' | 'dotted' | 'double' | 'none';
  color: string | ColorValue;
}

// ===== Motion Value Type =====
export interface MotionValue {
  duration: string;
  easing: string;
  delay?: string;
}

// ===== Union of All Value Types =====
export type TokenValue = ColorValue | TypographyValue | ShadowValue | BorderValue | MotionValue | string | number;

// ===== Design Token Interface (DB Schema) =====
export interface DesignToken {
  id: string;
  project_id: string;
  theme_id: string;
  name: string;               // "color.brand.primary" (dot-separated hierarchy)
  type: TokenType;
  value: TokenValue;          // JSONB - strong typed union
  scope: DesignTokenScope;
  alias_of?: string | null;
  css_variable?: string;      // CSS variable name (optional)
  created_at?: string;
  updated_at?: string;
}

// ===== Parsed Token Info (Client-Side) =====
export interface ParsedTokenName {
  category: string;           // "color"
  group?: string;             // "brand"
  tokenName?: string;         // "primary"
  fullName: string;           // "color.brand.primary"
}

export interface ParsedToken extends DesignToken {
  parsed: ParsedTokenName;
}

// ===== Resolved Token (RPC Result with Inheritance) =====
export interface ResolvedToken extends DesignToken {
  source_theme_id: string;
  is_inherited: boolean;
  inheritance_depth: number;
}

// ===== Token CRUD Input Types =====
export type CreateTokenInput = Omit<DesignToken, 'id' | 'created_at' | 'updated_at'>;

// ===== Token Sort Options =====
export type TokenSortBy = 'name' | 'type' | 'updated_at' | 'category';
export type TokenSortOrder = 'asc' | 'desc';

export interface TokenPreset {
  id: string;
  name: string;
  description?: string;
  values: Record<string, unknown>;  // token_id → value
}

// ===== Figma Token Format =====
export interface FigmaToken {
  $type: string;
  $value: unknown;
  $description?: string;
  $extensions?: {
    'com.figma'?: {
      hiddenFromPublishing?: boolean;
      scopes?: string[];
      codeSyntax?: Record<string, string>;
    };
  };
}

// ===== W3C Design Token Format =====
export interface W3CToken {
  $type: string;
  $value: unknown;
  $description?: string;
}

// ===== Tailwind Color Integration =====
export type TailwindColorName =
  | 'slate' | 'gray' | 'zinc' | 'neutral' | 'stone'
  | 'red' | 'orange' | 'amber' | 'yellow' | 'lime'
  | 'green' | 'emerald' | 'teal' | 'cyan' | 'sky'
  | 'blue' | 'indigo' | 'violet' | 'purple' | 'fuchsia'
  | 'pink' | 'rose';

// ===== Constants =====
export const TOKEN_CATEGORIES = [
  'color',
  'typography',
  'spacing',
  'shadow',
  'border',
  'radius',
  'motion',
  'other',
] as const;

// ===== Token Type Metadata =====
export interface TokenTypeMeta {
  icon: string;
  label: string;
  description: string;
}

// ===== Type Guards =====

// ===== G.2: Design Variable Types =====
// DesignToken과 별개 — Token은 HCT 구조화 값, Variable은 $-- 경량 참조

export type DesignVariableType = 'color' | 'string' | 'number';

/** 테마별 변수 값 (themeId가 null이면 기본값) */
export interface DesignVariableValue {
  themeId: string | null;
  value: string | number;
}

/** 디자인 변수 정의 */
export interface DesignVariable {
  id: string;
  project_id: string;
  /** 변수 이름 ($-- 접두사 없이 저장, e.g., 'primary', 'spacing-md') */
  name: string;
  type: DesignVariableType;
  /** 테마별 값 배열 (themeId=null이 기본값) */
  values: DesignVariableValue[];
  description?: string;
  group?: string;
  /** DesignToken alias (선택) — Token 값을 그대로 사용할 때 */
  tokenRef?: string;
  created_at?: string;
  updated_at?: string;
}

