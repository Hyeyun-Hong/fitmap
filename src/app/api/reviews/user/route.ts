import { getProduct } from "@/lib/data";
import { checkEditor, editorError, supabaseAdmin } from "@/lib/editorAuth";

// 편집자용: 아직 요약에 반영하지 않은 회원 리뷰 글을 불러온다(EDITOR_PASSWORD 필요).
// 글과 user_id는 브라우저 공개 키로 읽을 수 없고, 여기서도 user_id는 돌려주지 않는다.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; productId?: unknown };
  const auth = checkEditor(body.password);
  if (auth !== "ok") return editorError(auth);
  const productId = typeof body.productId === "string" ? body.productId : "";
  if (!getProduct(productId)) return Response.json({ error: "상품을 찾지 못했어요." }, { status: 400 });
  const sb = supabaseAdmin();
  if (!sb) return Response.json({ error: "Supabase 서버 키(SUPABASE_SECRET_KEY)가 없어 회원 리뷰를 불러올 수 없어요." }, { status: 503 });

  const { data, error } = await sb
    .from("user_reviews")
    .select("id, size_label, fit, body, created_at")
    .eq("product_id", productId)
    .eq("included", false)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) return Response.json({ error: "회원 리뷰를 불러오지 못했어요. Supabase에 user_reviews 표를 만들었는지 확인해 주세요." }, { status: 502 });
  return Response.json({ reviews: data ?? [] });
}
