import type { Category, ReferenceGarment } from "../types/fitmap";

/**
 * 구독 등급 정의. 등급 이름·요금·한도는 이 배열 한 곳에서만 정한다.
 * 다른 파일은 TIERS와 아래 함수만 import해서 쓴다. 한도의 null은 무제한.
 * 실제 결제는 없고, 고른 등급은 storage.ts가 localStorage에 저장한다(목업).
 */
export type TierId = "beginner" | "explorer" | "maker" | "master";

export interface Tier {
  id: TierId;
  name: string;
  level: number;
  /** 월 요금(원). 무료는 0 */
  monthlyPrice: number;
  /** 기준 옷 상의 등록 한도(벌). null이면 무제한 */
  topLimit: number | null;
  /** 기준 옷 하의 등록 한도(벌). null이면 무제한 */
  bottomLimit: number | null;
  /** 상의·하의 합계 월 핏 비교 한도(회). null이면 무제한 */
  monthlyCompareLimit: number | null;
}

export const TIERS: Tier[] = [
  { id: "beginner", name: "Fit Beginner", level: 1, monthlyPrice: 0, topLimit: 1, bottomLimit: 1, monthlyCompareLimit: 10 },
  { id: "explorer", name: "Fit Explorer", level: 2, monthlyPrice: 1900, topLimit: 3, bottomLimit: 3, monthlyCompareLimit: 50 },
  { id: "maker", name: "Fit Maker", level: 3, monthlyPrice: 3900, topLimit: 6, bottomLimit: 6, monthlyCompareLimit: 200 },
  { id: "master", name: "Fit Master", level: 4, monthlyPrice: 6900, topLimit: null, bottomLimit: null, monthlyCompareLimit: null },
];

export const DEFAULT_TIER: Tier = TIERS[0];

/** 비회원 월 핏 비교 한도(회). 비회원은 고른 등급과 상관없이 이 횟수까지만 비교한다 */
export const GUEST_MONTHLY_COMPARE_LIMIT = 5;

/** 회원 여부를 반영한 등급. 비회원이면 월 핏 비교 한도만 GUEST_MONTHLY_COMPARE_LIMIT로 줄인다 */
export const tierFor = (tier: Tier, member: boolean): Tier =>
  member ? tier : { ...tier, monthlyCompareLimit: GUEST_MONTHLY_COMPARE_LIMIT };

/** 저장된 값으로 등급 찾기. 없거나 모르는 값(예전 데이터 포함)이면 Fit Beginner */
export const tierById = (id: unknown): Tier => TIERS.find((t) => t.id === id) ?? DEFAULT_TIER;

/** 월 요금 표시: 0 → "무료", 1900 → "1,900원" */
export const formatPrice = (n: number) => (n === 0 ? "무료" : `${n.toLocaleString("ko-KR")}원`);

/** 한도 표시: null → "무제한", 3 → "3벌" */
export const formatLimit = (n: number | null, unit: string) => (n === null ? "무제한" : `${n.toLocaleString("ko-KR")}${unit}`);

/** 사용량 표시: "2/3벌", 무제한이면 "2벌 · 무제한" */
export const formatUsage = (used: number, limit: number | null, unit: string) =>
  limit === null ? `${used}${unit} · 무제한` : `${used}/${limit}${unit}`;

export const refLimitOf = (tier: Tier, category: Category) => (category === "top" ? tier.topLimit : tier.bottomLimit);

export const countRefs = (refs: ReferenceGarment[], category: Category) => refs.filter((r) => r.category === category).length;

/** 이 카테고리 기준 옷을 새로 등록할 수 있는지 */
export function canAddRef(tier: Tier, refs: ReferenceGarment[], category: Category): boolean {
  const limit = refLimitOf(tier, category);
  return limit === null || countRefs(refs, category) < limit;
}

// ---------- 월 핏 비교 사용량 ----------

/** 사용 기록. month(YYYY-MM)가 이번 달과 다르면 지난달 기록이라 0회로 본다 */
export interface CompareUsage {
  month: string;
  /** 이번 달에 핏 비교를 연 기록(compareKey: 상품 ID + 기준 옷 ID). 같은 상품이라도 기준 옷이 다르면 따로 센다 */
  productIds: string[];
}

/** 기기 시간 기준 연-월. 매월 1일 0시에 바뀐다 */
export const monthKey = (d: Date = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** 저장된 기록을 이번 달 기록으로 정리. 달이 바뀌었거나 형식이 깨졌으면 빈 기록 */
export function usageForMonth(raw: unknown, month: string): CompareUsage {
  const u = raw as Partial<CompareUsage> | null;
  if (!u || u.month !== month || !Array.isArray(u.productIds)) return { month, productIds: [] };
  return { month, productIds: u.productIds.filter((x): x is string => typeof x === "string") };
}

/** 남은 비교 횟수. 무제한이면 null */
export const remainingCompares = (tier: Tier, usage: CompareUsage) =>
  tier.monthlyCompareLimit === null ? null : Math.max(0, tier.monthlyCompareLimit - usage.productIds.length);

/** 비교 기록 키: 같은 상품이라도 기준 옷을 바꾸면 새 비교로 센다 */
export const compareKey = (productId: string, refId?: string) => (refId ? `${productId}|${refId}` : productId);

export const isCompared = (usage: CompareUsage, key: string) => usage.productIds.includes(key);

/**
 * 핏 비교 1회 사용. 이미 이번 달에 비교한 상품이면 차감 없이 그대로 연다.
 * 한도를 다 썼으면 ok: false
 */
export function takeCompareSlot(tier: Tier, usage: CompareUsage, productId: string): { ok: boolean; usage: CompareUsage } {
  if (isCompared(usage, productId)) return { ok: true, usage };
  const left = remainingCompares(tier, usage);
  if (left !== null && left <= 0) return { ok: false, usage };
  return { ok: true, usage: { month: usage.month, productIds: [...usage.productIds, productId] } };
}
