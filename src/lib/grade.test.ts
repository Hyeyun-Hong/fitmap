// 실행: npx tsx --test src/lib/grade.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_PLAN,
  GUEST,
  PLANS,
  PLAN_LIST,
  billingLabel,
  buyPass,
  canAddRef,
  cancelPremium,
  compareLabel,
  guestCompareLeft,
  parseGuestUsage,
  parsePlanState,
  planStatus,
  priceLabel,
  refLimitLabel,
  refsReadOnly,
  subscribePremium,
  takeGuestCompare,
  takeMemberCompare,
} from "./grade";
import type { PlanState } from "./grade";
import type { Category, ReferenceGarment } from "../types/fitmap";

const ref = (category: Category, i: number) =>
  ({ id: `R${category}${i}`, name: "옷", category, subCategory: category === "top" ? "tshirt" : "denim", measurements: {}, createdAt: "", isPrimary: i === 0, inputMethod: "manual" }) as ReferenceGarment;
const refs = (n: number) => Array.from({ length: n }, (_, i) => ref(i % 2 ? "bottom" : "top", i));

const T0 = new Date("2026-12-08T03:00:00Z");
const later = (days: number) => new Date(T0.getTime() + days * 86400000);

/** 서로 다른 상품을 n번 비교해 보고 성공 횟수 */
function compareMany(state: PlanState, n: number, now = T0, prefix = "P") {
  let s = state;
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const r = takeMemberCompare(s, `${prefix}${i}`, now);
    if (r.ok) ok++;
    s = r.state;
  }
  return { ok, state: s };
}

test("요금제 표 값과 표시 문구", () => {
  assert.deepEqual(
    PLAN_LIST.map((p) => [p.name, priceLabel(p), billingLabel(p), refLimitLabel(p), compareLabel(p), p.audience]),
    [
      ["비기너", "무료", "기본 무료", "최대 1개", "최초 3회", "신규·체험 고객"],
      ["핏 패스", "1,900원 / 10회권", "일회성 결제, 유효기간 6개월", "최대 5개", "10회 추가", "비정기 이용 고객"],
      ["프리미엄", "2,900원 / 월", "월 정기 구독", "무제한", "무제한", "고빈도 이용 고객"],
    ],
  );
  assert.deepEqual(GUEST, { refLimit: 1, compares: 1 });
});

test("저장값이 없거나 깨졌으면 비기너 처음 상태", () => {
  for (const v of [null, undefined, "", "gold", 3, { freeUsed: -1, passes: "x" }]) {
    const st = planStatus(parsePlanState(v), T0);
    assert.equal(st.plan.id, "beginner");
    assert.equal(st.compareLeft, 3);
  }
});

test("비기너: 최초 3회, 다 쓰면 비교 불가 · 기준 옷 조회만", () => {
  const { ok, state } = compareMany(EMPTY_PLAN, 5);
  assert.equal(ok, 3);
  const st = planStatus(state, T0);
  assert.equal(st.plan.id, "beginner");
  assert.equal(st.compareLeft, 0);
  assert.equal(refsReadOnly(st.compareLeft, st.refLimit, refs(1)), true);
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(0)), false, "비교 횟수가 없으면 등록도 막는다");
  // 이미 연 비교는 차감 없이 다시 열린다
  assert.equal(takeMemberCompare(state, "P0", T0).ok, true);
});

test("비기너 등록 한도 1개", () => {
  const st = planStatus(EMPTY_PLAN, T0);
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(0)), true);
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(1)), false);
  assert.equal(refsReadOnly(st.compareLeft, st.refLimit, refs(1)), false);
});

test("핏 패스: 무료 먼저, 그다음 10회 · 기준 옷 5개", () => {
  const s = buyPass(EMPTY_PLAN, T0);
  let st = planStatus(s, T0);
  assert.equal(st.plan.id, "pass");
  assert.equal(st.compareLeft, 13);
  assert.equal(st.activePasses[0].expiresAt, new Date("2027-06-08T03:00:00Z").toISOString());
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(4)), true);
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(5)), false);
  const used = compareMany(s, 4);
  st = planStatus(used.state, T0);
  assert.equal(st.freeLeft, 0);
  assert.equal(st.passLeft, 9, "무료 3회를 먼저 쓰고 패스에서 1회");
});

test("핏 패스 소진: 비교 불가, 기준 옷 5개는 지우지 않고 조회만", () => {
  const { ok, state } = compareMany(buyPass(EMPTY_PLAN, T0), 20);
  assert.equal(ok, 13);
  const st = planStatus(state, T0);
  assert.equal(st.passState, "exhausted");
  assert.equal(st.plan.id, "beginner");
  assert.equal(st.compareLeft, 0);
  assert.equal(refsReadOnly(st.compareLeft, st.refLimit, refs(5)), true);
  // 재구매하면 다시 비교 · 수정 가능(5개 이하)
  const again = planStatus(buyPass(state, T0), T0);
  assert.equal(again.compareLeft, 10);
  assert.equal(refsReadOnly(again.compareLeft, again.refLimit, refs(5)), false);
});

test("핏 패스 만료(6개월): 남은 횟수가 있어도 비교 불가, 기준 옷 조회만", () => {
  const { state } = compareMany(buyPass(EMPTY_PLAN, T0), 5); // 무료 3 + 패스 2, 패스 8회 남음
  assert.equal(planStatus(state, later(181)).passLeft, 8, "만료 전에는 남아 있음");
  const exp = planStatus(state, later(183));
  assert.equal(exp.passState, "expired");
  assert.equal(exp.compareLeft, 0);
  assert.equal(takeMemberCompare(state, "NEW", later(183)).ok, false);
  assert.equal(refsReadOnly(exp.compareLeft, exp.refLimit, refs(5)), true);
});

test("프리미엄: 무제한 비교 · 무제한 등록, 해지하면 남은 패스나 비기너로", () => {
  const s = subscribePremium(EMPTY_PLAN, T0);
  const { ok } = compareMany(s, 500);
  assert.equal(ok, 500);
  const st = planStatus(s, T0);
  assert.equal(st.compareLeft, null);
  assert.equal(canAddRef(st.compareLeft, st.refLimit, refs(50)), true);
  assert.equal(st.nextBillingAt, new Date("2027-01-08T03:00:00Z").toISOString());
  const off = planStatus(cancelPremium(s), T0);
  assert.equal(off.plan.id, "beginner");
  assert.equal(refsReadOnly(off.compareLeft, off.refLimit, refs(8)), true, "한도(1개)보다 많으면 조회만");
});

test("비회원: 기준 옷 1개, 핏 비교 평생 1회(달이 바뀌어도 초기화 안 함)", () => {
  let u = parseGuestUsage(null);
  assert.equal(guestCompareLeft(u), 1);
  const first = takeGuestCompare(u, "P1");
  assert.equal(first.ok, true);
  u = first.usage;
  assert.equal(guestCompareLeft(u), 0);
  assert.equal(takeGuestCompare(u, "P1").ok, true, "이미 연 비교는 다시 열림");
  assert.equal(takeGuestCompare(u, "P2").ok, false);
  // 예전 월 단위 기록 형식은 읽지 않는다
  assert.deepEqual(parseGuestUsage({ month: "2026-11", productIds: ["A", "B"] }).opened, []);
  assert.equal(canAddRef(1, GUEST.refLimit, refs(1)), false);
  assert.equal(PLANS.beginner.refLimit, GUEST.refLimit);
});
