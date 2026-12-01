import { getProduct } from "@/lib/data";
import { checkEditor, editorError } from "@/lib/editorAuth";
import { buildReviewInput, toReviewSummary } from "@/lib/prompts";

// 편집자가 붙여 넣은 리뷰 묶음을 Claude로 요약한다(/editor 전용).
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

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: "서버에 Claude API 키가 없어 AI 요약을 할 수 없어요. 한 줄 요약을 직접 써 주세요." }, { status: 503 });

  const model = process.env.ANTHROPIC_REVIEW_MODEL ?? "claude-haiku-5-5";
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: 1200,
        messages: [{ role: "user", content: buildReviewInput(product.brandName, product.name, product.id, reviews) }],
      }),
    });
    if (!res.ok) return Response.json({ error: `AI 호출이 실패했어요(${res.status}). 잠시 뒤 다시 해 주세요.` }, { status: 502 });

    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const parsed: unknown = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    const input = data.usage?.input_tokens ?? 0;
    const output = data.usage?.output_tokens ?? 0;
    return Response.json({
      summary: toReviewSummary(parsed, product.id, today),
      usage: { model, input, output, usd: model.includes("haiku") ? (input * PRICE.input + output * PRICE.output) / 1e6 : null },
    });
  } catch {
    return Response.json({ error: "AI 결과를 읽지 못했어요. 다시 한 번 눌러 주세요." }, { status: 502 });
  }
}
