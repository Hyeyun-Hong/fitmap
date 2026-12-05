"use client";
// 회원이 상품 상세에서 남기는 리뷰(Supabase user_reviews 표). supabase/user_reviews.sql 참고.
// 브라우저는 '상품 ID · 사이즈 느낌 · 반영 여부'만 읽어 리뷰 요약 막대에 개수를 더한다.
// 글 내용은 편집자 화면(/api/reviews/user, 서버 키)에서만 읽고, 편집자가 확인한 뒤 AI 요약에 넣는다.
import { useSyncExternalStore } from "react";
import type { MemberCounts } from "./prompts";
import { supabaseBrowser } from "./supabase";

export type Fit = keyof MemberCounts; // "small" | "true" | "large"
export const FIT_LABEL: Record<Fit, string> = { small: "작아요", true: "정사이즈예요", large: "커요" };
export const BODY_MIN = 10;
export const BODY_MAX = 500;

type Counts = Record<string, MemberCounts>;

// undefined: 아직 불러오는 중(또는 Supabase 없음)
let counts: Counts | undefined = undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** 아직 요약에 들어가지 않은 회원 리뷰 개수를 상품별로 다시 센다 */
export function reloadMemberCounts(): Promise<void> {
  const sb = supabaseBrowser();
  if (!sb) return Promise.resolve();
  loading = (async () => {
    const { data, error } = await sb.from("user_reviews").select("product_id, fit").eq("included", false);
    const next: Counts = {};
    // 표가 아직 없거나 연결이 안 되면 개수 없이 보여준다
    if (!error && data) {
      for (const row of data as { product_id: string; fit: Fit }[]) {
        const c = (next[row.product_id] ??= { small: 0, true: 0, large: 0 });
        if (row.fit in c) c[row.fit] += 1;
      }
    }
    counts = next;
    emit();
  })();
  return loading;
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  if (!loading) void reloadMemberCounts();
  return () => listeners.delete(cb);
};

/** 상품별 회원 리뷰 사이즈 느낌 개수. 불러오기 전에는 undefined */
export function useMemberCounts(): Counts | undefined {
  return useSyncExternalStore(
    subscribe,
    () => counts,
    () => undefined,
  );
}

export const memberTotal = (c: MemberCounts | undefined) => (c ? c.small + c.true + c.large : 0);

type Result = { ok: true } | { ok: false; message: string };

/** 리뷰 등록. 로그인한 회원만 쓸 수 있다(표의 RLS 정책) */
export async function submitMemberReview(input: { productId: string; sizeLabel: string | null; fit: Fit; body: string }): Promise<Result> {
  const sb = supabaseBrowser();
  if (!sb) return { ok: false, message: "회원 서버가 연결된 화면에서만 리뷰를 남길 수 있어요." };
  const { data } = await sb.auth.getSession();
  if (!data.session) return { ok: false, message: "로그인한 회원만 리뷰를 남길 수 있어요." };
  const body = input.body.trim();
  if (body.length < BODY_MIN) return { ok: false, message: `리뷰를 ${BODY_MIN}자 이상 써 주세요.` };
  const { error } = await sb.from("user_reviews").insert({
    product_id: input.productId,
    size_label: input.sizeLabel,
    fit: input.fit,
    body: body.slice(0, BODY_MAX),
  });
  if (error) {
    if (error.code === "23505") return { ok: false, message: "이 상품에는 이미 리뷰를 남기셨어요." };
    if (error.code === "42P01" || error.code === "PGRST205") return { ok: false, message: "리뷰 저장소가 아직 준비되지 않았어요. 잠시 뒤 다시 시도해 주세요." };
    return { ok: false, message: "리뷰를 저장하지 못했어요. 다시 시도해 주세요." };
  }
  await reloadMemberCounts();
  return { ok: true };
}
