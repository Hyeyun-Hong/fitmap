import type { ReferenceGarment } from "../types/fitmap";

/**
 * 요금제 정의와 계산. 가격·횟수·등록 한도·유효기간은 PLANS 한 곳에서만 정한다.
 * 화면 문구(가격 표시, "최초 3회" 등)도 아래 함수로 이 숫자에서 만든다. 숫자만 바꾸면 전체에 반영된다.
 * 실제 결제는 없고, 구매·구독 상태는 storage.ts가 localStorage에 저장한다(목업).
 * 한도의 null은 무제한.
 */
export type PlanId = "beginner" | "pass" | "premium";

export interface Plan {
  id: PlanId;
  name: string;
  /** 가격(원). 무료는 0. 핏 패스는 1장 가격, 프리미엄은 월 요금 */
  price: number;
  billing: "free" | "one_time" | "monthly";
  /** 기준 의류 등록 한도(상의+하의 합계, 개). null이면 무제한 */
  refLimit: number | null;
  /** 핏 비교 횟수. 비기너는 평생 무료 횟수, 핏 패스는 1장당 추가 횟수. null이면 무제한 */
  compares: number | null;
  /** 유효기간(개월). 핏 패스만 */
  validMonths: number | null;
  audience: string;
}

export const PLANS: Record<PlanId, Plan> = {
  beginner: { id: "beginner", name: "비기너", price: 0, billing: "free", refLimit: 1, compares: 3, validMonths: null, audience: "신규·체험 고객" },
  pass: { id: "pass", name: "핏 패스", price: 1900, billing: "one_time", refLimit: 5, compares: 10, validMonths: 6, audience: "비정기 이용 고객" },
  premium: { id: "premium", name: "프리미엄", price: 2900, billing: "monthly", refLimit: null, compares: null, validMonths: null, audience: "고빈도 이용 고객" },
};

export const PLAN_LIST: Plan[] = [PLANS.beginner, PLANS.pass, PLANS.premium];

/** 비회원 한도. 요금제와 상관없이 기준 옷 1개(FIT MAP 상품에서 불러온 옷만), 핏 비교는 이 기기에서 평생 1회(CLAUDE.md 회원 규칙) */
export const GUEST = { refLimit: 1, compares: 1 } as const;

// ---------- 표시 ----------

export const formatWon = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 가격: "무료", "1,900원 / 10회권", "2,900원 / 월" */
export function priceLabel(p: Plan): string {
  if (p.billing === "free") return "무료";
  if (p.billing === "one_time") return `${formatWon(p.price)} / ${p.compares}회권`;
  return `${formatWon(p.price)} / 월`;
}

/** 결제 방식: "기본 무료", "일회성 결제, 유효기간 6개월", "월 정기 구독" */
export function billingLabel(p: Plan): string {
  if (p.billing === "free") return "기본 무료";
  if (p.billing === "one_time") return `일회성 결제, 유효기간 ${p.validMonths}개월`;
  return "월 정기 구독";
}

/** 기준 의류 등록: "최대 1개", "무제한" */
export const refLimitLabel = (p: Plan) => (p.refLimit === null ? "무제한" : `최대 ${p.refLimit}개`);

/** 핏 비교: "최초 3회", "10회 추가", "무제한" */
export function compareLabel(p: Plan): string {
  if (p.compares === null) return "무제한";
  return p.billing === "free" ? `최초 ${p.compares}회` : `${p.compares}회 추가`;
}

/** 날짜 표시: 2026-12-08 */
export function dateLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** n개월 뒤. 1월 31일 + 1개월처럼 없는 날이면 그 달 말일 */
export function addMonths(iso: string, n: number): string {
  const d = new Date(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d.toISOString();
}

// ---------- 요금제 상태 (회원) ----------

/** 핏 패스 1장. 장마다 남은 횟수와 만료일을 따로 둔다(재구매해도 기존 잔여 횟수는 원래 만료일까지) */
export interface PassBatch {
  remaining: number;
  purchasedAt: string;
  expiresAt: string;
}

export interface PlanState {
  /** 비기너 무료 비교를 쓴 횟수(평생) */
  freeUsed: number;
  /** 산 핏 패스. 오래된 것부터 */
  passes: PassBatch[];
  /** 프리미엄 구독 시작 시각. 구독 중이 아니면 null */
  premiumSince: string | null;
  /** 횟수를 써서 연 비교(compareKey). 다시 열 때는 차감하지 않는다 */
  opened: string[];
}

export const EMPTY_PLAN: PlanState = { freeUsed: 0, passes: [], premiumSince: null, opened: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
const isDate = (x: unknown): x is string => isStr(x) && !Number.isNaN(Date.parse(x));

/** 저장값 정리. 없거나 깨졌으면 처음 상태(비기너). 예전 등급(fitmap.tier.v1)은 읽지 않으므로 모두 비기너로 시작한다 */
export function parsePlanState(raw: unknown): PlanState {
  const s = raw as Partial<PlanState> | null;
  if (!s || typeof s !== "object") return EMPTY_PLAN;
  const freeUsed = Number.isInteger(s.freeUsed) && (s.freeUsed as number) >= 0 ? (s.freeUsed as number) : 0;
  const passes = Array.isArray(s.passes)
    ? s.passes.filter(
        (p): p is PassBatch => !!p && Number.isInteger(p.remaining) && p.remaining >= 0 && isDate(p.purchasedAt) && isDate(p.expiresAt),
      )
    : [];
  return {
    freeUsed,
    passes,
    premiumSince: isDate(s.premiumSince) ? s.premiumSince : null,
    opened: Array.isArray(s.opened) ? s.opened.filter(isStr) : [],
  };
}

const passActive = (p: PassBatch, now: Date) => p.remaining > 0 && now.getTime() < Date.parse(p.expiresAt);

export interface PlanStatus {
  /** 지금 적용되는 요금제: 프리미엄 구독 중 → 프리미엄, 쓸 수 있는 핏 패스가 있으면 → 핏 패스, 아니면 비기너 */
  plan: Plan;
  /** 남은 무료 비교 */
  freeLeft: number;
  /** 쓸 수 있는 핏 패스(만료 전·잔여 있음). 만료일 빠른 순 */
  activePasses: PassBatch[];
  passLeft: number;
  /** 핏 패스 상태. none: 산 적 없음, exhausted: 횟수 소진, expired: 유효기간 지남 */
  passState: "none" | "active" | "exhausted" | "expired";
  /** 마지막으로 산 핏 패스 만료일(만료·소진 안내용) */
  lastPassExpiresAt: string | null;
  /** 남은 핏 비교 합계. null이면 무제한 */
  compareLeft: number | null;
  /** 기준 의류 등록 한도(합계). null이면 무제한 */
  refLimit: number | null;
  /** 프리미엄 다음 결제일 */
  nextBillingAt: string | null;
}

export function planStatus(state: PlanState, now: Date = new Date()): PlanStatus {
  const freeLeft = Math.max(0, (PLANS.beginner.compares ?? 0) - state.freeUsed);
  const activePasses = state.passes.filter((p) => passActive(p, now)).sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt));
  const passLeft = activePasses.reduce((n, p) => n + p.remaining, 0);
  const last = state.passes.length ? state.passes.reduce((a, b) => (Date.parse(b.purchasedAt) >= Date.parse(a.purchasedAt) ? b : a)) : null;
  const passState = !last ? "none" : activePasses.length ? "active" : now.getTime() >= Date.parse(last.expiresAt) ? "expired" : "exhausted";
  const premium = state.premiumSince !== null;
  const plan = premium ? PLANS.premium : passState === "active" ? PLANS.pass : PLANS.beginner;
  let nextBillingAt: string | null = null;
  if (state.premiumSince) {
    let k = 1;
    while (Date.parse(addMonths(state.premiumSince, k)) <= now.getTime()) k++;
    nextBillingAt = addMonths(state.premiumSince, k);
  }
  return {
    plan,
    freeLeft,
    activePasses,
    passLeft,
    passState,
    lastPassExpiresAt: last?.expiresAt ?? null,
    compareLeft: premium ? null : freeLeft + passLeft,
    refLimit: plan.refLimit,
    nextBillingAt,
  };
}

/** 핏 패스 구매(목업). 기존 패스 잔여는 원래 만료일 그대로, 새 패스만 오늘부터 유효기간 시작 */
export function buyPass(state: PlanState, now: Date = new Date()): PlanState {
  const at = now.toISOString();
  const batch: PassBatch = { remaining: PLANS.pass.compares ?? 0, purchasedAt: at, expiresAt: addMonths(at, PLANS.pass.validMonths ?? 0) };
  return { ...state, passes: [...state.passes, batch] };
}

export const subscribePremium = (state: PlanState, now: Date = new Date()): PlanState => ({ ...state, premiumSince: now.toISOString() });

export const cancelPremium = (state: PlanState): PlanState => ({ ...state, premiumSince: null });

/**
 * 회원 핏 비교 1회. 이미 연 비교면 차감 없이 연다.
 * 프리미엄은 차감 없음, 아니면 무료 횟수 → 만료일이 빠른 핏 패스 순으로 1회 쓴다. 남은 횟수가 없으면 ok: false
 */
export function takeMemberCompare(state: PlanState, key: string, now: Date = new Date()): { ok: boolean; state: PlanState } {
  if (state.opened.includes(key)) return { ok: true, state };
  const open = (s: PlanState) => ({ ok: true, state: { ...s, opened: [...s.opened, key] } });
  if (state.premiumSince) return open(state);
  if (planStatus(state, now).freeLeft > 0) return open({ ...state, freeUsed: state.freeUsed + 1 });
  const target = state.passes
    .filter((p) => passActive(p, now))
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))[0];
  if (!target) return { ok: false, state };
  return open({ ...state, passes: state.passes.map((p) => (p === target ? { ...p, remaining: p.remaining - 1 } : p)) });
}

// ---------- 기준 의류 등록 한도 (상의+하의 합계) ----------

/** 새 기준 의류를 등록할 수 있는지. 읽기 전용(비교 횟수 0회)이면 한도가 남아도 막는다 */
export const canAddRef = (compareLeft: number | null, refLimit: number | null, refs: ReferenceGarment[]) =>
  compareLeft !== 0 && (refLimit === null || refs.length < refLimit);

/**
 * 기준 의류 읽기 전용(조회만 가능, 추가·수정·삭제 불가). 등록한 옷은 지우지 않고 그대로 둔다.
 * - 남은 핏 비교가 0회: 비기너 무료 3회 소진, 핏 패스 소진·만료(재구매 전까지)
 * - 한도보다 많이 등록돼 있음: 핏 패스가 끝나 비기너 한도(1개)로 돌아왔거나 프리미엄 해지
 */
export const refsReadOnly = (compareLeft: number | null, refLimit: number | null, refs: ReferenceGarment[]) =>
  compareLeft === 0 || (refLimit !== null && refs.length > refLimit);

// ---------- 비회원 핏 비교 사용량 (평생) ----------

/** 비회원 사용 기록: 핏 비교를 연 기록(compareKey). 달이 바뀌어도 초기화하지 않는다 */
export interface GuestUsage {
  opened: string[];
}

/** 저장값 정리. 없거나 깨졌으면 빈 기록 */
export function parseGuestUsage(raw: unknown): GuestUsage {
  const u = raw as Partial<GuestUsage> | null;
  return { opened: u && Array.isArray(u.opened) ? u.opened.filter(isStr) : [] };
}

/** 비회원 남은 비교 횟수 */
export const guestCompareLeft = (usage: GuestUsage) => Math.max(0, GUEST.compares - usage.opened.length);

/** 비교 기록 키: 같은 상품이라도 기준 옷을 바꾸면 새 비교로 센다 */
export const compareKey = (productId: string, refId?: string) => (refId ? `${productId}|${refId}` : productId);

/** 비회원 핏 비교 1회. 이미 연 비교면 차감 없이 연다. 한도를 다 썼으면 ok: false */
export function takeGuestCompare(usage: GuestUsage, key: string): { ok: boolean; usage: GuestUsage } {
  if (usage.opened.includes(key)) return { ok: true, usage };
  if (guestCompareLeft(usage) <= 0) return { ok: false, usage };
  return { ok: true, usage: { opened: [...usage.opened, key] } };
}
