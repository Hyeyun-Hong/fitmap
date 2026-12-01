import { createClient } from "@supabase/supabase-js";
import { getProduct } from "@/lib/data";
import { checkEditor, editorError } from "@/lib/editorAuth";
import { toReviewSummary } from "@/lib/prompts";

// 편집자가 확인한 리뷰 요약을 Supabase review_overrides 표에 저장해 모두에게 바로 보이게 한다.
// 쓰기는 서버만 한다(SUPABASE_SECRET_KEY). 브라우저는 공개 키로 읽기만 할 수 있다(표의 RLS 정책).
function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

const notReady = () =>
  Response.json({ error: "Supabase 서버 키(SUPABASE_SECRET_KEY)가 설정되지 않아 모두에게 적용할 수 없어요. '이 기기에서만 미리 보기'나 'JSON 복사'를 써 주세요." }, { status: 503 });

/** 적용(저장·덮어쓰기) */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; review?: Record<string, unknown> };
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
  return Response.json({ ok: true, review });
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
