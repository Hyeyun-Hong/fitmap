import { getProduct } from "@/lib/data";
import { checkEditor, editorError, supabaseAdmin as admin } from "@/lib/editorAuth";
import { toReviewSummary } from "@/lib/prompts";

// 편집자가 확인한 리뷰 요약을 Supabase review_overrides 표에 저장해 모두에게 바로 보이게 한다.
// 쓰기는 서버만 한다(SUPABASE_SECRET_KEY). 브라우저는 공개 키로 읽기만 할 수 있다(표의 RLS 정책).
// 회원 리뷰를 넣어 만든 요약이면(userReviewIds) 그 리뷰를 '반영됨'으로 표시해 개수를 두 번 세지 않게 한다.
const UUID = /^[0-9a-f-]{36}$/i;

const notReady = () =>
  Response.json({ error: "Supabase 서버 키(SUPABASE_SECRET_KEY)가 설정되지 않아 모두에게 적용할 수 없어요. '이 기기에서만 미리 보기'나 'JSON 복사'를 써 주세요." }, { status: 503 });

/** 적용(저장·덮어쓰기) */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; review?: Record<string, unknown>; userReviewIds?: unknown };
  const auth = checkEditor(body.password);
  if (auth !== "ok") return editorError(auth);
  const sb = admin();
  if (!sb) return notReady();

  const src = body.review ?? {};
  const productId = typeof src.productId === "string" ? src.productId : "";
  if (!getProduct(productId)) return Response.json({ error: "상품을 찾지 못했어요." }, { status: 400 });
  const srcSource = (src.source ?? {}) as { description?: unknown; collectedAt?: unknown };
  const review = toReviewSummary(src, productId, typeof srcSource.collectedAt === "string" ? srcSource.collectedAt : new Date().toISOString().slice(0, 10));
  if (typeof srcSource.description === "string" && srcSource.description.trim()) review.source.description = srcSource.description.trim().slice(0, 120);
  if (!review.oneLine) return Response.json({ error: "한두 줄 요약을 써 주세요." }, { status: 400 });

  const { error } = await sb.from("review_overrides").upsert({ product_id: productId, summary: review, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: "저장에 실패했어요. Supabase에 review_overrides 표를 만들었는지 확인해 주세요." }, { status: 502 });

  const ids = Array.isArray(body.userReviewIds) ? body.userReviewIds.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 200) : [];
  let included = 0;
  if (ids.length) {
    const { data, error: markError } = await sb.from("user_reviews").update({ included: true }).in("id", ids).eq("product_id", productId).select("id");
    if (markError) return Response.json({ ok: true, review, included: 0, warning: "요약은 적용했지만 회원 리뷰를 '반영됨'으로 표시하지 못했어요. 사이즈 개수가 두 번 셀 수 있어요." });
    included = data?.length ?? 0;
  }
  return Response.json({ ok: true, review, included });
}

/** 되돌리기(배포된 원래 요약으로) */
export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; productId?: unknown };
  const auth = checkEditor(body.password);
  if (auth !== "ok") return editorError(auth);
  const sb = admin();
  if (!sb) return notReady();
  if (typeof body.productId !== "string") return Response.json({ error: "상품을 찾지 못했어요." }, { status: 400 });
  const { error } = await sb.from("review_overrides").delete().eq("product_id", body.productId);
  if (error) return Response.json({ error: "되돌리기에 실패했어요." }, { status: 502 });
  return Response.json({ ok: true });
}
