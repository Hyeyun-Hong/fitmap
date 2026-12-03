// 서버 전용 AI 호출. API Route(/api/opinion, /api/reviews/summarize)에서만 import한다.
// 어느 AI를 쓸지는 환경변수로 정한다:
//   ANTHROPIC_API_KEY가 있으면 Claude(유료), 없고 GEMINI_API_KEY가 있으면 구글 Gemini(무료 등급), 둘 다 없으면 고정 문장.
//   둘 다 있으면 Claude를 쓰다가 실패할 때만 Gemini로 넘어간다(예비).
// 무료 Gemini는 보낸 내용이 구글 서비스 개선에 쓰일 수 있으므로 개인 정보(이름·이메일 등)를 넣지 않는다.
// 지금 보내는 것은 실측 계산 결과와 편집자가 붙여 넣은 상품 리뷰뿐이다.

export type AiProvider = "claude" | "gemini";

export type AiResult = {
  provider: AiProvider;
  model: string;
  text: string;
  input: number;
  output: number;
};

export type AiError = { error: "no_key" } | { error: "http"; status: number } | { error: "empty" } | { error: "fetch_failed" };

/** 지금 설정으로 쓸 AI. 키가 없으면 null */
export function aiProvider(): AiProvider | null {
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
}

type Ask = { system?: string; user: string; maxTokens: number; purpose: "opinion" | "review" };

async function callClaude({ system, user, maxTokens, purpose }: Ask): Promise<AiResult | AiError> {
  const model = (purpose === "review" ? process.env.ANTHROPIC_REVIEW_MODEL : process.env.ANTHROPIC_MODEL) ?? "claude-haiku-5-5";
  const send = (body: Record<string, unknown>) =>
    fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, ...(system ? { system } : {}), messages: [{ role: "user", content: user }], ...body }),
    });
  // Haiku 5.5는 기본으로 생각(thinking)을 먼저 해서 max_tokens를 다 쓰면 답 글자가 비어 온다.
  // 계산 결과를 설명만 하는 일이라 생각을 끄고, 끌 수 없다고 하면(400) 토큰을 넉넉히 주고 한 번 더 보낸다
  let res = await send({ max_tokens: maxTokens, thinking: { type: "disabled" } });
  if (res.status === 400) res = await send({ max_tokens: maxTokens * 6 });
  if (!res.ok) return { error: "http", status: res.status };
  const data = (await res.json()) as {
    content?: { type: string; text?: string }[];
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  const text = data.content?.find((c) => c.type === "text")?.text ?? "";
  if (!text) return { error: "empty" };
  return { provider: "claude", model, text, input: data.usage?.input_tokens ?? 0, output: data.usage?.output_tokens ?? 0 };
}

async function callGemini({ system, user, maxTokens }: Ask): Promise<AiResult | AiError> {
  // 무료 등급에서 쓸 수 있는 모델(2026-12 확인). 바꾸려면 GEMINI_MODEL
  const model = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: [{ role: "user", parts: [{ text: user }] }],
      // 프롬프트가 JSON으로 답하라고 하므로 JSON만 받는다. 생각 토큰이 섞여도 잘리지 않게 넉넉히 준다
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: Math.max(maxTokens * 2, 1024) },
    }),
  });
  if (!res.ok) return { error: "http", status: res.status };
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
  if (!text) return { error: "empty" };
  return { provider: "gemini", model, text, input: data.usageMetadata?.promptTokenCount ?? 0, output: data.usageMetadata?.candidatesTokenCount ?? 0 };
}

/**
 * 프롬프트 하나를 보내고 글자 결과를 받는다.
 * Claude 키가 있으면 Claude를 먼저 쓰고, 실패하면(크레딧 소진·일시 장애 등) Gemini 키가 있을 때 Gemini로 한 번 더 시도한다.
 * purpose에 따라 Claude 모델 환경변수가 다르다(리뷰 요약은 ANTHROPIC_REVIEW_MODEL). Gemini는 GEMINI_MODEL 하나.
 */
export async function askAI(ask: Ask): Promise<AiResult | AiError> {
  const hasClaude = Boolean(process.env.ANTHROPIC_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasClaude && !hasGemini) return { error: "no_key" };
  if (hasClaude) {
    // 요청 자체가 실패하면(키에 줄바꿈 같은 잘못된 글자가 섞였거나 네트워크 문제) fetch_failed. 오류 문구는 키가 섞일 수 있어 남기지 않는다
    const r = await callClaude(ask).catch((): AiError => ({ error: "fetch_failed" }));
    if (!("error" in r) || !hasGemini) return r;
  }
  return callGemini(ask).catch((): AiError => ({ error: "fetch_failed" }));
}

/** AI 답에서 JSON 객체 부분만 꺼내 읽는다. 못 읽으면 예외 */
export function parseJsonObject(text: string): unknown {
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

/** 이름 표시용: 편집자 화면 사용량 줄에 쓴다 */
export const PROVIDER_LABEL: Record<AiProvider, string> = { claude: "Claude", gemini: "Gemini(무료)" };
