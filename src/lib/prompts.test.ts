// 실행: npx tsx --test src/lib/prompts.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MEMBER_ONLY_SOURCE, overallFromRatio, toReviewSummary, withMemberReviews } from "./prompts";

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

test("회원 리뷰 사이즈 느낌 개수를 요약에 더한다", () => {
  const base = toReviewSummary({ oneLine: "한 줄", reviewCount: 10, sizeFit: { ratio: { small: 1, true: 1, large: 0 } } }, "P101", "2026-12-05");
  const merged = withMemberReviews(base, "P101", { small: 2, true: 0, large: 0 })!;
  assert.deepEqual(merged.sizeFit.ratio, { small: 3, true: 1, large: 0 });
  assert.equal(merged.sizeFit.overall, "작게 느껴짐");
  assert.equal(merged.reviewCount, 12);
  assert.equal(merged.oneLine, "한 줄");
  // 회원 리뷰가 없으면 그대로
  assert.equal(withMemberReviews(base, "P101", { small: 0, true: 0, large: 0 }), base);
  assert.equal(withMemberReviews(null, "P101", undefined), null);
});

test("편집자가 개수 없이 정한 딱지는 회원 리뷰가 몇 개 생겨도 그대로 둔다", () => {
  const base = { ...toReviewSummary({ oneLine: "한 줄" }, "P101", "2026-12-05") };
  base.sizeFit = { ...base.sizeFit, overall: "정사이즈" };
  const merged = withMemberReviews(base, "P101", { small: 3, true: 0, large: 0 })!;
  assert.equal(merged.sizeFit.overall, "정사이즈");
  assert.deepEqual(merged.sizeFit.ratio, { small: 3, true: 0, large: 0 });
});

test("요약이 없는 상품은 회원 개수만으로 작은 요약을 만든다", () => {
  const s = withMemberReviews(null, "P101", { small: 0, true: 3, large: 1 })!;
  assert.equal(s.sizeFit.overall, "정사이즈");
  assert.equal(s.reviewCount, 4);
  assert.equal(s.source.description, MEMBER_ONLY_SOURCE);
  assert.equal(s.oneLine, undefined);
});
