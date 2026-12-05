import { getProduct } from "@/lib/data";
import { checkEditor, editorError } from "@/lib/editorAuth";
import { buildReviewInput, toReviewSummary } from "@/lib/prompts";
import { askAI, parseJsonObject } from "@/lib/ai";

// 편집자가 붙여 넣은 리뷰 묶음을 AI로 요약한다(/editor 전용). Claude 키가 있으면 Claude, 없으면 무료 Gemini.
// 결과는 바로 공개되지 않는다. 편집자가 확인한 뒤 이 기기에 적용하거나 PR로 공개 반영한다.
const MAX_CHARS = 30000;
// Haiku 5.5 요금(2026-12 확인): 입력 $0.10, 출력 $0.50 / 100만 토큰
const PRICE = { input: 0.1, output: 0.5 };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; productId?: unknown; reviews?: unknown };
  const auth = checkEditor(body.password);
  if (auth !== "ok") return editorError(auth);

  const product = typeof body.productId === "string" ? getProduct(body.productId) : undefined;
  if (!product) return Response.json({ error: "상품을 찾지 못했어요." }, { status: 400 });
  const reviews = typeof body.reviews === "string" ? body.reviews.trim() : "";
  if (reviews.length < 20) return Response.json({ error: "리뷰를 20자 이상 붙여 넣어 주세요." }, { status: 400 });
  if (reviews.length > MAX_CHARS) return Response.json({ error: `리뷰는 ${MAX_CHARS.toLocaleString()}자까지 넣을 수 있어요.` }, { status: 400 });

  try {
    const r = await askAI({ user: buildReviewInput(product.brandName, product.name, product.id, reviews), maxTokens: 1200, purpose: "review" });
    if ("error" in r) {
      if (r.error === "no_key")
        return Response.json({ error: "서버에 AI 키(GEMINI_API_KEY 또는 ANTHROPIC_API_KEY)가 없어 AI 요약을 할 수 없어요. 한 줄 요약을 직접 써 주세요." }, { status: 503 });
      if (r.error === "http" && r.status === 429)
        return Response.json({ error: "무료 사용량을 잠깐 넘었어요. 1분쯤 뒤에 다시 눌러 주세요." }, { status: 429 });
      return Response.json({ error: `AI 호출이 실패했어요${r.error === "http" ? `(${r.status})` : ""}. 잠시 뒤 다시 해 주세요.` }, { status: 502 });
    }
    const parsed = parseJsonObject(r.text);
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    // Gemini 무료 등급은 0원. Claude Haiku만 요금을 계산한다
    const usd = r.provider === "claude" && r.model.includes("haiku") ? (r.input * PRICE.input + r.output * PRICE.output) / 1e6 : null;
    return Response.json({
      summary: toReviewSummary(parsed, product.id, today),
      usage: { model: r.model, provider: r.provider, input: r.input, output: r.output, usd },
    });
  } catch {
    return Response.json({ error: "AI 결과를 읽지 못했어요. 다시 한 번 눌러 주세요." }, { status: 502 });
  }
}
