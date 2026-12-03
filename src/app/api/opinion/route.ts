import { OPINION_SYSTEM_PROMPT } from "@/lib/prompts";
import { askAI, parseJsonObject } from "@/lib/ai";

// API 키는 서버에서만 읽는다(Claude 키가 있으면 Claude, 없으면 무료 Gemini 키, 둘 다 없으면 fallback).
// 키가 없거나 호출이 실패하면 fallback 신호만 돌려주고, 화면은 계산 결과로 만든 기본 문장을 그대로 보여준다.
export async function POST(req: Request) {
  try {
    const { input } = (await req.json()) as { input?: string };
    if (!input || typeof input !== "string" || input.length > 8000) return Response.json({ fallback: true });

    const r = await askAI({ system: OPINION_SYSTEM_PROMPT, user: input, maxTokens: 400, purpose: "opinion" });
    // 원인 확인용(키 값은 내보내지 않는다): no_key / http_401 / empty
    if ("error" in r) return Response.json({ fallback: true, reason: r.error === "http" ? `http_${r.status}` : r.error });

    const parsed = parseJsonObject(r.text) as Record<string, unknown>;
    return Response.json({
      headline: String(parsed.headline ?? ""),
      opinion: String(parsed.opinion ?? ""),
      recommendedSize: parsed.recommendedSize ?? null,
      caution: String(parsed.caution ?? ""),
      provider: r.provider,
      fallback: false,
    });
  } catch {
    return Response.json({ fallback: true, reason: "parse" });
  }
}
