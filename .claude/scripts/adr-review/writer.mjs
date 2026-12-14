#!/usr/bin/env node
/**
 * ADR Review Layer 0 Writer
 *
 * Reads a JSON payload from stdin and writes docs/adr/reviews/NNN.md:
 *   - `issues`  → appends a new round (round number auto-increments)
 *   - `resolve` → updates the outcome of issues in earlier rounds (frontmatter only)
 * Both may go in one payload. The schema lives in docs/adr/reviews/README.md.
 *
 * Usage: cat payload.json | node writer.mjs
 * Exit:  0 saved · 1 saved to a separate file (existing frontmatter malformed) · 2 rejected
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

// ADR_REVIEWS_DIR 는 CLI 테스트용 — 평소에는 저장소의 docs/adr/reviews.
const DEFAULT_REVIEWS_DIR =
  process.env.ADR_REVIEWS_DIR ||
  resolve(dirname(fileURLToPath(import.meta.url)), "../../../docs/adr/reviews");

// 값 목록의 정본 — validate.mjs 가 import 한다. 바꾸면 docs/adr/reviews/README.md 와
// .claude/skills/review-adr/references/persistence.md 의 목록도 같이 고친다.
export const VALID_SEVERITY = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
export const VALID_CATEGORY = [
  "evidence-missing",
  "generator-extension-gap",
  "migration-cost-unquantified",
  "phase-split-late",
  "ssot-violation",
  "alternative-strawman",
  "risk-4axis-incomplete",
  "adr-structure-violation",
  "correctness", // phase 구현 판독 — 구현이 Decision · Gate 와 어긋남 (2026-10-08, ADR-256 R4·5)
  "design-gap", // 설계대로 구현하면 틀린 동작 — 빠진 경로 · 분기 · 서로 충돌하는 계약 (2026-12-14)
  "gate-ineffective", // Gate 가 집행 경로에 없거나 · 동시에 만족할 수 없거나 · 실패를 못 잡음 (2026-12-14)
  "doc-drift", // 인용 줄 · 번호 · 수치 · 문구가 현재 코드 · 본문과 어긋남, 동작 영향 없음 (2026-12-14)
  "other",
];
export const VALID_OUTCOME = ["fixed", "deferred", "rejected", "pending"];
export const VALID_REVIEWER = ["claude", "codex", "human", "claude+codex"];
// design = 설계 리뷰 · phase = phase 구현 판독 · verify = 수리 검증 (phase 가 있으면 그 phase 의 것)
export const VALID_KIND = ["design", "phase", "verify"];

const hasValue = (value) =>
  value !== undefined && value !== null && String(value).trim() !== "";

export function roundLabel({ kind, phase }) {
  if (kind === "design") return "설계 리뷰";
  if (kind === "phase") return `phase ${phase} 판독`;
  if (kind === "verify")
    return hasValue(phase) ? `phase ${phase} 수리 검증` : "설계 수리 검증";
  return "";
}

function validateResolve(list) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("resolve must be a non-empty array");
  }
  for (const [i, item] of list.entries()) {
    if (!Number.isInteger(item?.round)) {
      throw new Error(`resolve[${i}].round must be an integer`);
    }
    if (!hasValue(item.id)) throw new Error(`resolve[${i}].id missing`);
    if (!VALID_OUTCOME.includes(item.outcome)) {
      throw new Error(`resolve[${i}].outcome invalid: ${item.outcome}`);
    }
  }
}

function validateRound(payload) {
  if (!Array.isArray(payload.issues)) throw new Error("issues must be array");
  if (
    payload.reviewer !== undefined &&
    !VALID_REVIEWER.includes(payload.reviewer)
  ) {
    throw new Error(
      `reviewer invalid: ${payload.reviewer} — one of: ${VALID_REVIEWER.join(" | ")}`,
    );
  }
  if (payload.kind === undefined) {
    throw new Error(
      `kind missing — one of: ${VALID_KIND.join(" | ")} (설계 리뷰 · phase 구현 판독 · 수리 검증)`,
    );
  }
  if (!VALID_KIND.includes(payload.kind)) {
    throw new Error(
      `kind invalid: ${payload.kind} — one of: ${VALID_KIND.join(" | ")}`,
    );
  }
  if (payload.kind === "phase" && !hasValue(payload.phase)) {
    throw new Error('phase missing — kind "phase" needs the phase it read');
  }
  for (const [i, issue] of payload.issues.entries()) {
    for (const key of ["severity", "category", "summary"]) {
      if (issue[key] === undefined)
        throw new Error(`issues[${i}].${key} missing`);
    }
    if (!VALID_SEVERITY.includes(issue.severity)) {
      throw new Error(`issues[${i}].severity invalid: ${issue.severity}`);
    }
    if (!VALID_CATEGORY.includes(issue.category)) {
      throw new Error(
        `issues[${i}].category invalid: ${issue.category} — one of: ${VALID_CATEGORY.join(" | ")}`,
      );
    }
    if (issue.outcome && !VALID_OUTCOME.includes(issue.outcome)) {
      throw new Error(`issues[${i}].outcome invalid: ${issue.outcome}`);
    }
  }
}

export function validatePayload(payload) {
  if (payload.adr === undefined) throw new Error("Missing required: adr");
  if (payload.issues === undefined && payload.resolve === undefined) {
    throw new Error(
      "Missing required: issues (new round) or resolve (outcome update)",
    );
  }
  if (payload.resolve !== undefined) validateResolve(payload.resolve);
  if (payload.issues !== undefined) validateRound(payload);
}

export function buildReviewEntry(payload, round) {
  return {
    round,
    ts: payload.ts || new Date().toISOString(),
    reviewer: payload.reviewer || "claude",
    source: payload.source || "live",
    kind: payload.kind,
    ...(hasValue(payload.phase) && { phase: String(payload.phase).trim() }),
    ...(hasValue(payload.scope) && { scope: String(payload.scope).trim() }),
    issues: payload.issues.map((issue, i) => ({
      id: issue.id || `${issue.severity[0].toLowerCase()}${i + 1}`,
      severity: issue.severity,
      category: issue.category,
      summary: issue.summary,
      ...(issue.evidence && { evidence: issue.evidence }),
      ...(issue.root_cause && { root_cause: issue.root_cause }),
      outcome: issue.outcome || "pending",
      ...(issue.addressed_in && { addressed_in: issue.addressed_in }),
    })),
    // 선택 필드 — 있는 그대로 보존 (2026-08-28)
    ...(payload.hate &&
      typeof payload.hate === "object" && { hate: payload.hate }),
    ...(payload.prism &&
      typeof payload.prism === "object" && { prism: payload.prism }),
  };
}

export function formatBodySection(entry, bodyMd) {
  const date = entry.ts.slice(0, 10);
  const label = roundLabel(entry);
  const header = `\n## Round ${entry.round} — ${date} (reviewer: ${entry.reviewer})${label ? ` — ${label}` : ""}\n\n`;
  const body = (bodyMd && bodyMd.trim()) || "(no body provided)";
  return header + body + "\n";
}

/**
 * 같은 범위 (설계 또는 phase N) 의 같은 종류 round 가 이미 있으면 경고를 돌려준다.
 * 저장은 막지 않는다 — 판독 기록은 남기고, 보고 여부는 실행자가 정한다
 * (.claude/rules/review-loop-closure.md §1). kind 없는 옛 round 는 세지 않는다.
 */
export function capWarnings(reviews, entry) {
  const scopeKey = (r) => (hasValue(r.phase) ? String(r.phase).trim() : "");
  const prior = reviews.filter(
    (r) => r.kind === entry.kind && scopeKey(r) === scopeKey(entry),
  ).length;
  if (prior === 0) return [];
  return [
    `${roundLabel(entry)} ${prior + 1}회째 — 상한은 범위마다 판독 1회 + 수리 검증 1회 (.claude/rules/review-loop-closure.md §1). 설계 · 범위가 바뀌어 다시 읽은 것이 아니면 사용자에게 보고한다.`,
  ];
}

function applyResolve(frontmatter, list) {
  const targets = list.map((item, i) => {
    const review = frontmatter.reviews.find((r) => r.round === item.round);
    if (!review)
      throw new Error(`resolve[${i}]: round ${item.round} not found`);
    const matches = (review.issues || []).filter((is) => is.id === item.id);
    if (matches.length === 0) {
      throw new Error(
        `resolve[${i}]: round ${item.round} has no issue ${item.id}`,
      );
    }
    if (matches.length > 1) {
      throw new Error(
        `resolve[${i}]: round ${item.round} has ${matches.length} issues with id ${item.id}`,
      );
    }
    return [matches[0], item];
  });
  // 대상이 전부 확인된 뒤에만 바꾼다 — 하나라도 없으면 아무것도 쓰지 않는다.
  for (const [issue, item] of targets) {
    issue.outcome = item.outcome;
    if (hasValue(item.addressed_in)) issue.addressed_in = item.addressed_in;
  }
  return targets.length;
}

export function save(payload, dir = DEFAULT_REVIEWS_DIR) {
  validatePayload(payload);
  const nnn = String(payload.adr).padStart(3, "0");
  const filePath = resolve(dir, `${nnn}.md`);
  const appendsRound = payload.issues !== undefined;
  mkdirSync(dir, { recursive: true });

  let frontmatter;
  let body;
  let malformed = false;

  if (existsSync(filePath)) {
    const raw = readFileSync(filePath, "utf8");
    try {
      const parsed = matter(raw);
      if (!parsed.data || !Array.isArray(parsed.data.reviews)) {
        throw new Error("reviews array missing");
      }
      frontmatter = parsed.data;
      body = parsed.content;
    } catch {
      malformed = true;
    }
  }

  if (payload.resolve !== undefined && (malformed || !frontmatter)) {
    throw new Error(
      malformed
        ? `resolve: ${nnn}.md frontmatter is malformed — repair it first`
        : `resolve: no review file for ADR ${nnn}`,
    );
  }

  if (malformed) {
    // Separate save — original preserved
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const sepPath = resolve(dir, `${nnn}.${ts}.md`);
    const entry = buildReviewEntry(payload, 1);
    const sepFm = {
      adr: payload.adr,
      title: payload.title || "(unknown)",
      reviews: [entry],
    };
    const sepBody =
      `# ADR-${nnn} Review Log (recovered ${ts})\n` +
      formatBodySection(entry, payload.bodyMd);
    writeFileSync(sepPath, matter.stringify(sepBody, sepFm));
    return { path: sepPath, round: 1, malformed: true, warnings: [] };
  }

  if (!frontmatter) {
    // New file
    frontmatter = {
      adr: payload.adr,
      title: payload.title || "(unknown)",
      reviews: [],
    };
    body = `# ADR-${nnn} Review Log\n`;
  }

  const result = { path: filePath, warnings: [] };
  if (payload.resolve !== undefined) {
    result.resolved = applyResolve(frontmatter, payload.resolve);
  }
  if (appendsRound) {
    const entry = buildReviewEntry(payload, frontmatter.reviews.length + 1);
    result.warnings = capWarnings(frontmatter.reviews, entry);
    frontmatter.reviews.push(entry);
    body += formatBodySection(entry, payload.bodyMd);
    result.round = entry.round;
  }
  writeFileSync(filePath, matter.stringify(body, frontmatter));
  return result;
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]}`) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    raw += chunk;
  });
  process.stdin.on("end", () => {
    try {
      const payload = JSON.parse(raw);
      const result = save(payload);
      if (result.malformed) {
        process.stdout.write(
          `→ saved (malformed recovery) to ${result.path}\n`,
        );
        process.exit(1);
      }
      if (result.resolved !== undefined) {
        process.stdout.write(
          `→ resolved ${result.resolved} issue(s) in ${result.path}\n`,
        );
      }
      if (result.round !== undefined) {
        process.stdout.write(
          `→ saved to ${result.path} (round ${result.round})\n`,
        );
      }
      for (const warning of result.warnings) {
        process.stdout.write(`⚠ ${warning}\n`);
      }
      process.exit(0);
    } catch (err) {
      process.stderr.write(`writer: ${err.message}\n`);
      process.exit(2);
    }
  });
}
