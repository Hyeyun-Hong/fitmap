// 실행: npx tsx --test src/lib/grade.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GUEST_MONTHLY_COMPARE_LIMIT, TIERS, canAddRef, tierFor, compareKey, formatLimit, formatPrice, monthKey, remainingCompares, takeCompareSlot, tierById, usageForMonth } from "./grade";
import type { CompareUsage } from "./grade";
import type { Category, ReferenceGarment } from "../types/fitmap";

const ref = (category: Category, i: number): ReferenceGarment =>
  ({ id: `R${category}${i}`, name: "옷", category, subCategory: category === "top" ? "tshirt" : "denim", measurements: {}, createdAt: "", isPrimary: i === 0, inputMethod: "manual" }) as ReferenceGarment;
const refs = (top: number, bottom: number) => [...Array.from({ length: top }, (_, i) => ref("top", i)), ...Array.from({ length: bottom }, (_, i) => ref("bottom", i))];

test("등급 표 값", () => {
  assert.deepEqual(
    TIERS.map((t) => [t.name, t.monthlyPrice, t.topLimit, t.bottomLimit, t.monthlyCompareLimit]),
    [
      ["Fit Beginner", 0, 1, 1, 10],
      ["Fit Explorer", 1900, 3, 3, 50],
      ["Fit Maker", 3900, 6, 6, 200],
      ["Fit Master", 6900, null, null, null],
    ],
  );
});

test("저장값이 없거나 모르는 값이면 Fit Beginner", () => {
  for (const v of [null, undefined, "", "gold", "Fit Explorer", 2]) assert.equal(tierById(v).id, "beginner");
  assert.equal(tierById("maker").name, "Fit Maker");
});

test("표시 형식", () => {
  assert.equal(formatPrice(0), "무료");
  assert.equal(formatPrice(1900), "1,900원");
  assert.equal(formatLimit(null, "회"), "무제한");
  assert.equal(formatLimit(200, "회"), "200회");
});

test("기준 옷 등록 한도는 상의·하의 따로", () => {
  const limits = { beginner: 1, explorer: 3, maker: 6 } as const;
  for (const [id, n] of Object.entries(limits)) {
    const t = tierById(id);
    assert.equal(canAddRef(t, refs(n - 1, 0), "top"), true, `${id} 상의 ${n - 1}벌이면 추가 가능`);
    assert.equal(canAddRef(t, refs(n, 0), "top"), false, `${id} 상의 ${n}벌이면 막힘`);
    assert.equal(canAddRef(t, refs(n, 0), "bottom"), true, `${id} 상의가 꽉 차도 하의는 가능`);
    assert.equal(canAddRef(t, refs(0, n), "bottom"), false);
  }
  assert.equal(canAddRef(tierById("master"), refs(100, 100), "top"), true);
});

/** 서로 다른 상품을 n번 비교해 보고 성공 횟수 */
function compareMany(id: string, n: number, start: CompareUsage = { month: "2026-11", productIds: [] }) {
  let usage = start;
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const r = takeCompareSlot(tierById(id), usage, `P${i}`);
    if (r.ok) ok++;
    usage = r.usage;
  }
  return { ok, usage };
}

test("월 핏 비교 한도", () => {
  assert.equal(compareMany("beginner", 15).ok, 10);
  assert.equal(compareMany("explorer", 60).ok, 50);
  assert.equal(compareMany("maker", 250).ok, 200);
  const master = compareMany("master", 1000);
  assert.equal(master.ok, 1000);
  assert.equal(remainingCompares(tierById("master"), master.usage), null);
});

test("이번 달에 이미 비교한 상품은 차감하지 않는다", () => {
  const { usage } = compareMany("beginner", 10);
  assert.equal(remainingCompares(tierById("beginner"), usage), 0);
  const again = takeCompareSlot(tierById("beginner"), usage, "P3");
  assert.equal(again.ok, true);
  assert.equal(again.usage.productIds.length, 10);
  assert.equal(takeCompareSlot(tierById("beginner"), usage, "NEW").ok, false);
});

test("같은 상품이라도 기준 옷을 바꾸면 새로 차감한다", () => {
  const t = tierById("beginner");
  const first = takeCompareSlot(t, { month: "2026-12", productIds: [] }, compareKey("P101", "R1"));
  const same = takeCompareSlot(t, first.usage, compareKey("P101", "R1"));
  assert.equal(same.usage.productIds.length, 1);
  const other = takeCompareSlot(t, same.usage, compareKey("P101", "R2"));
  assert.equal(other.usage.productIds.length, 2);
  assert.equal(compareKey("P101"), "P101");
});

test("월이 바뀌면 사용량이 초기화된다", () => {
  assert.equal(monthKey(new Date(2026, 10, 30, 23, 59)), "2026-11");
  assert.equal(monthKey(new Date(2026, 11, 1, 0, 0)), "2026-12");
  const nov = compareMany("beginner", 10).usage;
  assert.deepEqual(usageForMonth(nov, "2026-11").productIds.length, 10);
  const dec = usageForMonth(nov, "2026-12");
  assert.deepEqual(dec, { month: "2026-12", productIds: [] });
  assert.equal(remainingCompares(tierById("beginner"), dec), 10);
  // 깨진 기록도 빈 기록으로
  assert.deepEqual(usageForMonth("oops", "2026-12").productIds, []);
});

test("비회원은 등급과 상관없이 월 핏 비교 5회", () => {
  const usage: CompareUsage = { month: "2026-12", productIds: ["P1", "P2", "P3", "P4", "P5"] };
  for (const t of TIERS) {
    assert.equal(tierFor(t, false).monthlyCompareLimit, GUEST_MONTHLY_COMPARE_LIMIT);
    assert.equal(takeCompareSlot(tierFor(t, false), usage, "P6").ok, false);
    // 이미 비교한 상품은 비회원도 그대로 열린다
    assert.equal(takeCompareSlot(tierFor(t, false), usage, "P1").ok, true);
    // 회원은 등급 한도 그대로
    assert.deepEqual(tierFor(t, true), t);
  }
  assert.equal(takeCompareSlot(tierFor(TIERS[0], true), usage, "P6").ok, true);
});
