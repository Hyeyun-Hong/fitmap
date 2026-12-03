// 실행: npx tsx --test src/lib/prompts.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { overallFromRatio, toReviewSummary } from "./prompts";

test("사이즈 딱지는 언급 개수 비율로 정한다", () => {
  assert.equal(overallFromRatio({ small: 0, true: 1, large: 1 }), "언급 없음");
  assert.equal(overallFromRatio({ small: 1, true: 2, large: 7 }), "크게 느껴짐");
  assert.equal(overallFromRatio({ small: 6, true: 4, large: 0 }), "작게 느껴짐");
  assert.equal(overallFromRatio({ small: 1, true: 3, large: 1 }), "정사이즈");
  assert.equal(overallFromRatio({ small: 4, true: 2, large: 4 }), "의견 갈림");
  // 경계: 정확히 60%면 그쪽
  assert.equal(overallFromRatio({ small: 0, true: 2, large: 3 }), "크게 느껴짐");
});

test("AI가 고른 딱지와 상관없이 개수로 다시 정한다", () => {
  const s = toReviewSummary({ sizeFit: { overall: "정사이즈", ratio: { small: 4, true: 3, large: 3 } } }, "P101", "2026-12-03");
  assert.equal(s.sizeFit.overall, "의견 갈림");
});
