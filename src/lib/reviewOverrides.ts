"use client";
// 편집자가 '모두에게 바로 적용'한 리뷰 요약(Supabase review_overrides 표)을 읽는다.
// 화면 우선순위: 이 기기에서만 미리 보기 > 모두에게 바로 적용 > 배포된 data/review-summaries.json
// 그 위에 아직 요약에 들어가지 않은 회원 리뷰의 사이즈 느낌 개수를 더한다(userReviews.ts).
import { useSyncExternalStore } from "react";
import type { ReviewSummary } from "@/types/fitmap";
import { supabaseBrowser } from "./supabase";
import { useEditorReviews } from "./storage";
import { withMemberReviews } from "./prompts";
import { memberTotal, useMemberCounts } from "./userReviews";

type Overrides = Record<string, ReviewSummary>;

// undefined: 아직 불러오는 중(또는 Supabase 없음)
let overrides: Overrides | undefined = undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** 표 전체를 다시 읽는다(상품 117개 수준이라 한 번에 읽어도 가볍다) */
export function reloadReviewOverrides(): Promise<void> {
  const sb = supabaseBrowser();
  if (!sb) return Promise.resolve();
  loading = (async () => {
    const { data, error } = await sb.from("review_overrides").select("product_id, summary");
    // 표가 아직 없거나 연결이 안 되면 배포된 데이터만 보여준다
    overrides = error || !data ? {} : Object.fromEntries(data.map((r) => [r.product_id as string, r.summary as ReviewSummary]));
    emit();
  })();
  return loading;
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  if (!loading) void reloadReviewOverrides();
  return () => listeners.delete(cb);
};

/** 모두에게 바로 적용된 요약 전체. 불러오기 전에는 undefined */
export function useReviewOverrides(): Overrides | undefined {
  return useSyncExternalStore(
    subscribe,
    () => overrides,
    () => undefined,
  );
}

/** 상품 상세·비교 결과에 보여줄 리뷰 요약(회원 리뷰 개수 포함)과 더해진 회원 리뷰 수 */
export function useShownReview(productId: string, published: ReviewSummary | null): { review: ReviewSummary | null; memberCount: number } {
  const local = useEditorReviews();
  const live = useReviewOverrides();
  const members = useMemberCounts()?.[productId];
  const base = local?.[productId] ?? live?.[productId] ?? published;
  return { review: withMemberReviews(base, productId, members), memberCount: memberTotal(members) };
}
