"use client";
// 기준 옷 저장소 (MVP: 브라우저 localStorage). 다른 파일에서 localStorage를 직접 쓰지 않는다.
import { useMemo, useSyncExternalStore } from "react";
import type { Category, ReferenceGarment, ReviewSummary } from "../types/fitmap";
import { GUEST, buyPass, cancelPremium, guestCompareLeft, parseGuestUsage, parsePlanState, planStatus, subscribePremium, takeGuestCompare, takeMemberCompare } from "./grade";
import type { GuestUsage, PlanState, PlanStatus } from "./grade";

const KEY = "fitmap.references.v1";
const EVT = "fitmap-references";

function read(): ReferenceGarment[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ReferenceGarment[]) : [];
  } catch {
    return [];
  }
}

function write(list: ReferenceGarment[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVT));
}

export function addReference(ref: Omit<ReferenceGarment, "id" | "createdAt" | "isPrimary">) {
  const list = read();
  const hasPrimary = list.some((r) => r.category === ref.category && r.isPrimary);
  const item: ReferenceGarment = {
    ...ref,
    id: `R${Date.now()}`,
    createdAt: new Date().toISOString(),
    isPrimary: !hasPrimary,
  };
  write([...list, item]);
  return item;
}

/** 저장된 기준 옷 전체(훅이 아닌 곳에서 한도 확인용) */
export const getReferences = (): ReferenceGarment[] => read();

export function getReference(id: string): ReferenceGarment | null {
  return read().find((r) => r.id === id) ?? null;
}

/**
 * 기준 옷 수정. 같은 id 항목을 덮어쓴다(새 항목을 만들지 않음).
 * id · createdAt · isPrimary · category는 기존 값을 유지한다. 대상이 없으면 null
 */
export function updateReference(
  id: string,
  patch: Omit<ReferenceGarment, "id" | "createdAt" | "isPrimary" | "category">,
): ReferenceGarment | null {
  const list = read();
  const target = list.find((r) => r.id === id);
  if (!target) return null;
  const item: ReferenceGarment = {
    ...patch,
    id: target.id,
    createdAt: target.createdAt,
    isPrimary: target.isPrimary,
    category: target.category,
  };
  write(list.map((r) => (r.id === id ? item : r)));
  return item;
}

export function removeReference(id: string) {
  const list = read();
  const target = list.find((r) => r.id === id);
  let next = list.filter((r) => r.id !== id);
  // 대표 옷을 지우면 같은 카테고리의 첫 번째 옷을 대표로
  if (target?.isPrimary) {
    const first = next.find((r) => r.category === target.category);
    if (first) next = next.map((r) => (r.id === first.id ? { ...r, isPrimary: true } : r));
  }
  write(next);
}

export function setPrimary(id: string) {
  const list = read();
  const target = list.find((r) => r.id === id);
  if (!target) return;
  write(list.map((r) => (r.category === target.category ? { ...r, isPrimary: r.id === id } : r)));
}

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVT, cb);
  };
};
const getSnapshot = () => localStorage.getItem(KEY) ?? "[]";
const getServerSnapshot = () => null;

/** 저장된 기준 옷 목록. 서버 렌더링 중에는 null */
export function useReferences(): ReferenceGarment[] | null {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => {
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as ReferenceGarment[];
    } catch {
      return [];
    }
  }, [raw]);
}

export const primaryOf = (refs: ReferenceGarment[] | null, category: Category) =>
  refs?.find((r) => r.category === category && r.isPrimary) ?? refs?.find((r) => r.category === category) ?? null;

// ---------- 찜(상품·브랜드) · 최근 본 상품 (ID 목록) ----------

const LIKES = "fitmap.likes.v1";
const BRAND_LIKES = "fitmap.brandLikes.v1";
const RECENT = "fitmap.recent.v1";
const RECENT_MAX = 20;
const LIST_EVT = "fitmap-lists";

function readIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]) {
  localStorage.setItem(key, JSON.stringify(ids));
  window.dispatchEvent(new Event(LIST_EVT));
}

/** 찜한 상품 ID 목록(최근 찜한 순) */
export const getLikes = (): string[] => readIds(LIKES);

export const isLiked = (productId: string) => getLikes().includes(productId);

/** 찜 추가. 이미 있으면 그대로 둔다 */
export function addLike(productId: string) {
  const ids = getLikes();
  if (ids.includes(productId)) return;
  writeIds(LIKES, [productId, ...ids]);
}

export function removeLike(productId: string) {
  const ids = getLikes();
  if (!ids.includes(productId)) return;
  writeIds(LIKES, ids.filter((x) => x !== productId));
}

export function toggleLike(productId: string) {
  if (isLiked(productId)) removeLike(productId);
  else addLike(productId);
}

// 브랜드 찜: 상품 찜과 같은 방식(브랜드 ID 목록, 최근 찜한 순)

/** 찜한 브랜드 ID 목록(최근 찜한 순) */
export const getBrandLikes = (): string[] => readIds(BRAND_LIKES);

export const isBrandLiked = (brandId: string) => getBrandLikes().includes(brandId);

/** 브랜드 찜 추가. 이미 있으면 그대로 둔다 */
export function addBrandLike(brandId: string) {
  const ids = getBrandLikes();
  if (ids.includes(brandId)) return;
  writeIds(BRAND_LIKES, [brandId, ...ids]);
}

export function removeBrandLike(brandId: string) {
  const ids = getBrandLikes();
  if (!ids.includes(brandId)) return;
  writeIds(BRAND_LIKES, ids.filter((x) => x !== brandId));
}

export function toggleBrandLike(brandId: string) {
  if (isBrandLiked(brandId)) removeBrandLike(brandId);
  else addBrandLike(brandId);
}

/** 상품 상세를 열 때 호출. 가장 최근 본 상품이 맨 앞 */
export function addRecent(productId: string) {
  const ids = readIds(RECENT);
  if (ids[0] === productId) return;
  writeIds(RECENT, [productId, ...ids.filter((x) => x !== productId)].slice(0, RECENT_MAX));
}

export function clearRecent() {
  writeIds(RECENT, []);
}

const subscribeLists = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(LIST_EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(LIST_EVT, cb);
  };
};

function useIds(key: string): string[] | null {
  const raw = useSyncExternalStore(subscribeLists, () => localStorage.getItem(key) ?? "[]", getServerSnapshot);
  return useMemo(() => {
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as string[];
    } catch {
      return [];
    }
  }, [raw]);
}

/** 찜한 상품 ID. 서버 렌더링 중에는 null */
export const useLikes = () => useIds(LIKES);
/** 찜한 브랜드 ID. 서버 렌더링 중에는 null */
export const useBrandLikes = () => useIds(BRAND_LIKES);
/** 최근 본 상품 ID(최신순). 서버 렌더링 중에는 null */
export const useRecent = () => useIds(RECENT);

// ---------- 시연용 로그인(실제 계정 없음) ----------
// 비밀번호는 받기만 하고 저장하지 않는다. 이 기기에 이메일·이름만 남긴다.

const AUTH = "fitmap.auth.v1";
const AUTH_EVT = "fitmap-auth";
export type Auth = { mode: "member"; email: string; name: string } | { mode: "guest" };

function readAuth(): Auth | null {
  try {
    const v = JSON.parse(localStorage.getItem(AUTH) ?? "null") as Auth | null;
    return v && (v.mode === "guest" || (v.mode === "member" && typeof v.email === "string")) ? v : null;
  } catch {
    return null;
  }
}

function writeAuth(v: Auth | null) {
  if (v) localStorage.setItem(AUTH, JSON.stringify(v));
  else localStorage.removeItem(AUTH);
  window.dispatchEvent(new Event(AUTH_EVT));
}

/** 로그인 여부. 아직 고르지 않았으면 null */
export const getAuth = readAuth;
export const loginDemo = (email: string, name?: string) =>
  writeAuth({ mode: "member", email: email.trim(), name: name?.trim() || email.trim().split("@")[0] });
export const continueAsGuest = () => writeAuth({ mode: "guest" });
export const logout = () => writeAuth(null);

const subscribeAuth = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(AUTH_EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(AUTH_EVT, cb);
  };
};

/** 로그인 상태. 서버 렌더링 중에는 undefined, 고르지 않았으면 null */
export function useAuth(): Auth | null | undefined {
  const raw = useSyncExternalStore(subscribeAuth, () => localStorage.getItem(AUTH) ?? "", () => undefined);
  return useMemo(() => (raw === undefined ? undefined : readAuth()), [raw]);
}

// ---------- 스플래시(세션당 한 번) ----------
// layout.tsx의 인라인 스크립트도 같은 키를 읽는다(그리기 전에 숨기려고)
export const SPLASH_KEY = "fitmap.splashSeen";
export function markSplashSeen() {
  try {
    sessionStorage.setItem(SPLASH_KEY, "1");
  } catch {}
}

// ---------- 온보딩(서비스 소개 3장, 기기당 한 번) ----------
// 이미 이 앱을 써 본 사람(기준 옷·찜·로그인 기록 등 fitmap.* 저장값이 있는 기기)에게는 띄우지 않는다
const ONBOARDING = "fitmap.onboardingSeen.v1";
export function hasSeenOnboarding(): boolean {
  try {
    if (localStorage.getItem(ONBOARDING) === "1") return true;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("fitmap.") && k !== ONBOARDING) {
        localStorage.setItem(ONBOARDING, "1");
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}
export function markOnboardingSeen() {
  try {
    localStorage.setItem(ONBOARDING, "1");
  } catch {}
}

// ---------- 요금제(목업) · 핏 비교 사용량 ----------
// 결제 없이 구매·구독 상태만 저장한다. 요금제 정의와 계산은 grade.ts

const PLAN = "fitmap.plan.v2";
// 비회원 사용량. 예전 월 단위 기록(fitmap.compareUsage.v1)은 읽지 않는다
const USAGE = "fitmap.guestCompare.v2";
const PLAN_EVT = "fitmap-plan";

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(PLAN_EVT));
}

/** 요금제 상태(회원). 저장값이 없거나 깨졌으면 비기너 처음 상태 */
export const getPlanState = (): PlanState => parsePlanState(readJson(PLAN));

/** 지금 적용되는 요금제와 남은 횟수 · 등록 한도 */
export const getPlanStatus = (): PlanStatus => planStatus(getPlanState());

/** 지금 남은 핏 비교(null이면 무제한)와 기준 의류 등록 한도. 회원은 요금제, 비회원은 GUEST */
export function getLimits(member: boolean): { compareLeft: number | null; refLimit: number | null } {
  if (!member) return { compareLeft: guestCompareLeft(getCompareUsage()), refLimit: GUEST.refLimit };
  const s = getPlanStatus();
  return { compareLeft: s.compareLeft, refLimit: s.refLimit };
}

/** 핏 패스 구매(목업). 결제 없이 저장만 한다 */
export function purchasePass() {
  writeJson(PLAN, buyPass(getPlanState()));
}

/** 프리미엄 구독 시작(목업) */
export function startPremium() {
  writeJson(PLAN, subscribePremium(getPlanState()));
}

/** 프리미엄 구독 해지(목업). 핏 패스 잔여가 있으면 핏 패스로, 없으면 비기너로 돌아간다 */
export function endPremium() {
  writeJson(PLAN, cancelPremium(getPlanState()));
}

/** 비회원 핏 비교 사용 기록(평생) */
export const getCompareUsage = (): GuestUsage => parseGuestUsage(readJson(USAGE));

/**
 * "핏 비교하기"를 눌렀을 때 호출. 이미 연 비교면 차감 없이 true, 남은 횟수가 있으면 1회 쓰고 true, 없으면 false.
 * 회원은 요금제(무료 → 핏 패스 순, 프리미엄 무제한), 비회원은 평생 1회(grade.ts GUEST)
 */
export function startCompare(key: string, member: boolean): boolean {
  if (member) {
    const { ok, state } = takeMemberCompare(getPlanState(), key);
    if (ok) writeJson(PLAN, state);
    return ok;
  }
  const { ok, usage } = takeGuestCompare(getCompareUsage(), key);
  if (ok) writeJson(USAGE, usage);
  return ok;
}

const subscribePlan = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(PLAN_EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PLAN_EVT, cb);
  };
};

/** 요금제 상태. 서버 렌더링 중에는 null */
export function usePlanState(): PlanState | null {
  const raw = useSyncExternalStore(subscribePlan, () => localStorage.getItem(PLAN) ?? "", getServerSnapshot);
  return useMemo(() => (raw === null ? null : getPlanState()), [raw]);
}

/** 비회원 핏 비교 사용 기록. 서버 렌더링 중에는 null */
export function useCompareUsage(): GuestUsage | null {
  const raw = useSyncExternalStore(subscribePlan, () => localStorage.getItem(USAGE) ?? "", getServerSnapshot);
  return useMemo(() => (raw === null ? null : getCompareUsage()), [raw]);
}

// ---------- 홈 추천 최소 핏 유사도 (0~100 정수) ----------
// 0이면 거르지 않는다. 홈 추천 슬라이드에만 쓴다.

const MIN_SIM = "fitmap.minSimilarity.v1";
const MIN_SIM_EVT = "fitmap-min-similarity";

/** 0~100으로 맞추고 반올림한다 */
const clampPercent = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

/** 저장값 해석. 없거나 숫자가 아니거나 0~100 정수가 아니면 0 */
function parseMinSimilarity(raw: string | null): number {
  if (raw === null || raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : 0;
}

/** 홈 추천 최소 핏 유사도(%) */
export const getMinSimilarity = (): number => {
  try {
    return parseMinSimilarity(localStorage.getItem(MIN_SIM));
  } catch {
    return 0;
  }
};

/** 저장 전에 반올림하고 0~100으로 맞춘다. 숫자가 아니면 저장하지 않는다 */
export function setMinSimilarity(v: number) {
  if (!Number.isFinite(v)) return;
  localStorage.setItem(MIN_SIM, String(clampPercent(v)));
  window.dispatchEvent(new Event(MIN_SIM_EVT));
}

const subscribeMinSim = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(MIN_SIM_EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(MIN_SIM_EVT, cb);
  };
};

/** 홈 추천 최소 핏 유사도(%). 서버 렌더링 중에는 null */
export function useMinSimilarity(): number | null {
  return useSyncExternalStore(subscribeMinSim, getMinSimilarity, getServerSnapshot);
}

// ---------- 편집자가 이 기기에 적용한 리뷰 요약 ----------
// /editor에서 만든 요약을 이 브라우저에서만 미리 보려고 쓴다.
// 모두에게 보이게 하려면 '모두에게 바로 적용'(Supabase, reviewOverrides.ts)을 쓴다.

const EDITOR_REVIEWS = "fitmap.editorReviews.v1";

function readEditorReviews(): Record<string, ReviewSummary> {
  const v = readJson(EDITOR_REVIEWS);
  return v && typeof v === "object" ? (v as Record<string, ReviewSummary>) : {};
}

/** 이 기기에만 리뷰 요약을 덮어쓴다 */
export function saveEditorReview(review: ReviewSummary) {
  writeJson(EDITOR_REVIEWS, { ...readEditorReviews(), [review.productId]: review });
}

export function removeEditorReview(productId: string) {
  const all = readEditorReviews();
  delete all[productId];
  writeJson(EDITOR_REVIEWS, all);
}

/** 이 기기에 적용한 리뷰 요약 전체. 서버 렌더링 중에는 null */
export function useEditorReviews(): Record<string, ReviewSummary> | null {
  const raw = useSyncExternalStore(subscribePlan, () => localStorage.getItem(EDITOR_REVIEWS) ?? "", getServerSnapshot);
  return useMemo(() => (raw === null ? null : readEditorReviews()), [raw]);
}
