// AI 프롬프트 모음
// REVIEW_ANALYSIS_PROMPT: 상품별 리뷰 분석 (사전 생성용. 채팅에서 사람이 돌리고 결과를 data/review-summaries.json에 저장)
// OPINION_SYSTEM_PROMPT: 개인 맞춤 종합 의견 (/api/opinion에서 실시간 호출)

import { AiOpinion, ComparisonResult, Product, ReferenceGarment, ReviewSummary } from "../types/fitmap";
import { PARAMS, describeDiff, similarityGrade } from "./fit";

export const REVIEW_ANALYSIS_PROMPT = `아래는 [브랜드] [상품명]의 구매 리뷰다. 리뷰에 적힌 내용만 근거로 JSON으로 정리해라.
규칙:
- 리뷰에 없는 내용은 추측하지 말고 빈 배열로 둔다.
- 리뷰 문장을 그대로 옮기지 말고 요약한다.
- "크다/작다" 의견은 실측 수치와 별개로, 신축성·두께·세탁 후 수축 같은 착용감 언급 위주로 정리한다.
- sizeFit.ratio에는 사이즈를 언급한 리뷰 개수를 센다(작다 small / 정사이즈 true / 크다 large). 리뷰 하나는 한 번만 센다. 사이즈 얘기가 없는 리뷰는 세지 않는다.
  - "한 치수 작게 사세요", "S로 교환했어요"처럼 작은 사이즈를 권하면 크다(large)로 센다.
  - "한 치수 크게 사세요", "끼어요", "줄었어요"처럼 큰 사이즈를 권하거나 작다고 하면 작다(small)로 센다.
  - "평소 사이즈 그대로", "잘 맞아요"는 정사이즈(true)로 센다.
  - "오버핏이에요"처럼 핏 스타일만 말하고 크다·작다를 판단하지 않은 리뷰는 세지 않는다.
- JSON 외의 말은 쓰지 않는다.

{
  "productId": "",
  "reviewCount": 0,
  "oneLine": "사이즈·핏·소재를 아우르는 한두 문장 요약(80자 안쪽, ~요체)",
  "sizeFit": {
    "overall": "작게 느껴짐 | 정사이즈 | 크게 느껴짐 | 의견 갈림 | 언급 없음",
    "ratio": { "small": 0, "true": 0, "large": 0 },
    "byPart": [{ "part": "어깨|가슴|기장|소매|허리|허벅지|밑위|밑단", "note": "" }],
    "stretch": "있음 | 약간 | 없음 | 언급 없음"
  },
  "materialQuality": { "pros": [], "cons": [] },
  "cautions": [],
  "confidence": "높음(30개 이상) | 보통(10~29개) | 낮음(9개 이하)",
  "source": { "description": "", "collectedAt": "YYYY-MM-DD" }
}

[리뷰 원문]`;

export const OPINION_SYSTEM_PROMPT = `너는 의류 핏 비교 서비스 FIT MAP의 안내 문구 작성자다.
입력으로 사용자의 기준 옷, 비교 상품, 사이즈별 실측 차이, 추천 사이즈, 리뷰 분석 결과(JSON)를 받는다.

규칙:
- 숫자는 입력값만 쓴다. 새 수치를 만들거나 계산하지 않는다.
- 차이 해석은 입력에 주어진 문구(거의 같음 (오차 범위) / 약간 큼 / 큼 등)를 따른다. "오차 범위"는 측정 오차 안이라 사실상 같다는 뜻이다.
- 유사도 등급(grade: 매우 비슷 / 비슷 / 차이 있음)은 입력값을 그대로 쓴다.
- closeSizes가 비어 있지 않으면 추천 사이즈와 그 사이즈들이 모두 비슷하다고 알리고, 추천 사이즈가 조금 더 가깝다고 쓴다.
- 비교 불가 항목은 "비교 불가"라고만 쓰고 추정하지 않는다.
- 리뷰 분석이 없으면 실측 근거로만 쓴다. confidence가 "낮음"이면 "리뷰가 적어 참고 수준"이라고 밝힌다.
- 실측과 리뷰가 엇갈리면 둘 다 제시하고 단정하지 않는다.
- "딱 맞습니다", "보장", "정확히" 같은 단정 표현은 쓰지 않는다. 핏은 "유사도"로 표현한다.
- 존댓말(~요체), 자연스러운 한국어.

반드시 아래 JSON만 출력한다:
{"headline": "15자 이내", "opinion": "3~4문장", "recommendedSize": "사이즈 또는 null", "caution": "한 줄"}`;

/** /api/opinion에 보낼 사용자 메시지 */
export function buildOpinionInput(
  ref: ReferenceGarment,
  product: Product,
  result: ComparisonResult,
  review: ReviewSummary | null,
): string {
  const rec = result.bySize.find((s) => s.sizeLabel === result.recommendedSize);
  return JSON.stringify(
    {
      reference: { name: ref.name, brand: ref.brandName ?? null, size: ref.size ?? null },
      product: { brand: product.brandName, name: product.name },
      recommendedSize: result.recommendedSize,
      similarity: rec?.similarity ?? null,
      grade: similarityGrade(rec?.similarity),
      closeSizes: result.closeSizes,
      diffs: (rec?.diffs ?? []).map((d) => ({ part: d.label, diffCm: d.diff, meaning: describeDiff(d) })),
      warnings: result.warnings,
      review,
    },
    null,
    2,
  );
}

/** API 실패나 키 미설정 시 보여줄 고정 문장 (AI 없이 계산 결과로 만든다) */
/** 마지막 글자 받침에 맞춰 은/는을 붙인다 */
export const eunNeun = (word: string) => {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return "은(는)";
  return (code - 0xac00) % 28 ? "은" : "는";
};

/** 알파벳·숫자를 읽었을 때 받침이 있으면 true (M=엠, L=엘, 30=삼십 / S=에스, 32=삼십이) */
const LATIN_BATCHIM = new Set(["L", "M", "N", "R", "0", "1", "3", "6", "7", "8"]);

/** 마지막 글자 받침에 맞춰 이/가를 붙인다. 사이즈 라벨(M, XL, 30, 28(074))도 읽는 소리로 판단한다 */
export const iGa = (word: string) => {
  const w = word.replace(/\([^)]*\)\s*$/, "").trim() || word;
  const last = w.charAt(w.length - 1);
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? "이" : "가";
  if (/[A-Za-z0-9]/.test(last)) return LATIN_BATCHIM.has(last.toUpperCase()) ? "이" : "가";
  return "이(가)";
};

/**
 * 추천 사이즈와 점수가 가까운 사이즈가 있을 때 안내: "M·L 모두 비슷해요 (M이 조금 더 가까워요)"
 * 어떤 사이즈를 넣을지는 fit.ts의 closeSizes가 정한다.
 */
export function closeSizesText(result: ComparisonResult): string | null {
  if (!result.recommendedSize || result.closeSizes.length === 0) return null;
  const rec = result.recommendedSize;
  return `${[rec, ...result.closeSizes].join("·")} 모두 비슷해요 (${rec}${iGa(rec)} 조금 더 가까워요)`;
}

/** API 키가 없거나 호출이 실패했을 때 계산 결과만으로 만드는 종합 의견 */
export function fallbackOpinion(result: ComparisonResult): AiOpinion {
  const rec = result.bySize.find((s) => s.sizeLabel === result.recommendedSize);
  if (!rec || rec.similarity === null) {
    return {
      headline: "비교 정보 부족",
      opinion: "비교할 수 있는 실측 항목이 부족해 종합 의견을 만들지 못했어요. 공식 페이지의 사이즈표를 함께 확인해 주세요.",
      recommendedSize: null,
      caution: result.warnings[0] ?? "실측 비교는 착용감을 보장하지 않아요.",
      fallback: true,
    };
  }

  // "가슴단면은 4.5cm 크고, 소매길이는 27.3cm 작아요"처럼 이어 쓴다
  const differ = rec.diffs.filter((d) => d.diff !== null && d.status !== "same");
  const phrase = differ
    .map((d, i) => {
      const big = (d.diff as number) > 0;
      const slight = d.status === "slightly_larger" || d.status === "slightly_smaller";
      const last = i === differ.length - 1;
      const verb = big ? (last ? "커요" : "크고") : last ? "작아요" : "작고";
      return `${d.label}${eunNeun(d.label)} ${Math.abs(d.diff as number)}cm ${slight ? "약간 " : ""}${verb}`;
    })
    .join(", ");
  const unknown = rec.diffs.filter((d) => d.diff === null).map((d) => d.label);
  const unknownText = unknown.length ? ` ${unknown.join(", ")}${eunNeun(unknown.at(-1) as string)} 비교하지 못했어요.` : "";

  // 등급이 "차이 있음"이면 "가장 비슷한 사이즈"라고만 말한다
  const low = similarityGrade(rec.similarity) === "차이 있음";
  const lead = low
    ? `어느 사이즈도 기준 옷과 차이가 큰 편이에요. 그중 ${rec.sizeLabel} 사이즈가 가장 비슷해요.`
    : `${rec.sizeLabel} 사이즈가 기준 옷과 가장 비슷해요.`;
  const close = closeSizesText(result);
  const closeText = close ? ` ${close}.` : "";
  const body = differ.length === 0 ? ` 비교한 항목은 모두 측정 오차(${PARAMS.errorMargin}cm) 안이라 거의 같아요.` : ` 기준 옷보다 ${phrase}.`;

  // 차이가 가장 큰 부위를 짚어 준다("큼" 상태, 즉 오차 + 사이즈 한 칸을 넘을 때만)
  const biggest = [...differ].sort((a, b) => Math.abs(b.diff as number) - Math.abs(a.diff as number))[0];
  const caution =
    result.warnings[0] ??
    (biggest && (biggest.status === "larger" || biggest.status === "smaller")
      ? `${biggest.label} 차이가 가장 커요. 이 부분의 핏은 리뷰나 공식 사이즈표로 한 번 더 확인해 보세요.`
      : unknown.length
        ? "비교하지 못한 항목은 공식 페이지 사이즈표에서 직접 확인해 주세요."
        : "실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요.");

  return {
    headline: low ? `가장 비슷한 사이즈 ${rec.sizeLabel}` : `${rec.sizeLabel} 사이즈 유사도 ${rec.similarity}% · ${similarityGrade(rec.similarity)}`,
    opinion: lead + closeText + body + unknownText,
    recommendedSize: rec.sizeLabel,
    caution,
    fallback: true,
  };
}

/** 유사도 숫자 아래에 붙이는 계산 기준 한 줄(자세한 설명은 서비스 안내) */
export const SIMILARITY_ONE_LINER = "같은 부위끼리 cm 차이를 점수로 바꾸고(측정 오차 안은 약하게 감점), 핏에 중요한 부위일수록 크게 반영한 평균이에요.";

const SHORT: Record<string, string> = {
  shoulder: "어깨",
  chest: "가슴",
  length: "기장",
  sleeve: "소매",
  waist: "허리",
  thigh: "허벅지",
  rise: "밑위",
  hem: "밑단",
};
/** 크면/작으면 쓰는 말 [이어쓰기, 끝맺기] */
const WORDS: Record<string, { big: [string, string]; small: [string, string] }> = {
  shoulder: { big: ["넓고", "넓어요"], small: ["좁고", "좁아요"] },
  chest: { big: ["넉넉하고", "넉넉해요"], small: ["타이트하고", "타이트해요"] },
  waist: { big: ["넉넉하고", "넉넉해요"], small: ["타이트하고", "타이트해요"] },
  thigh: { big: ["넉넉하고", "넉넉해요"], small: ["타이트하고", "타이트해요"] },
  hem: { big: ["넓고", "넓어요"], small: ["좁고", "좁아요"] },
  length: { big: ["길고", "길어요"], small: ["짧고", "짧아요"] },
  sleeve: { big: ["길고", "길어요"], small: ["짧고", "짧아요"] },
  rise: { big: ["깊고", "깊어요"], small: ["얕고", "얕아요"] },
};

/**
 * 부위별 차이를 한 문장으로: "기준 옷과 비교하면 어깨는 비슷하고, 가슴은 조금 넉넉하고, 기장은 짧아요."
 * 숫자는 fit.ts가 정한 상태(same/slightly/larger…)만 보고 말로 바꾼다.
 */
export function fitSummary(diffs: ComparisonResult["bySize"][number]["diffs"]): string | null {
  const ok = diffs.filter((d) => d.diff !== null && SHORT[d.part]);
  if (ok.length === 0) return null;
  if (ok.every((d) => d.status === "same")) return "비교한 부위가 모두 기준 옷과 거의 같아요.";
  const body = ok
    .map((d, i) => {
      const last = i === ok.length - 1;
      const name = SHORT[d.part];
      if (d.status === "same") return `${name}${eunNeun(name)} ${last ? "비슷해요" : "비슷하고"}`;
      const big = (d.diff as number) > 0;
      const slight = d.status === "slightly_larger" || d.status === "slightly_smaller";
      const w = WORDS[d.part][big ? "big" : "small"][last ? 1 : 0];
      return `${name}${eunNeun(name)} ${slight ? "조금 " : ""}${w}`;
    })
    .join(", ");
  return `기준 옷과 비교하면 ${body}.`;
}

/** REVIEW_ANALYSIS_PROMPT의 [브랜드] [상품명]을 채우고 리뷰 원문을 붙인 사용자 메시지 */
export const buildReviewInput = (brandName: string, productName: string, productId: string, reviews: string) =>
  REVIEW_ANALYSIS_PROMPT.replace("[브랜드]", brandName).replace("[상품명]", productName) +
  `\n(productId: ${productId})\n\n${reviews.trim()}`;

/** 사이즈 딱지 기준: 한쪽 의견이 이 비율 이상이면 그쪽, 아니면 '의견 갈림' */
export const SIZE_MAJORITY = 0.6;
/** 사이즈를 언급한 리뷰가 이보다 적으면 '언급 없음' */
export const SIZE_MIN_MENTIONS = 3;

/**
 * 사이즈 딱지(작게 느껴짐 · 정사이즈 · 크게 느껴짐 · 의견 갈림 · 언급 없음)를 AI 판단 대신 개수로 정한다.
 * 예: 작다 2 · 정사이즈 3 · 크다 5 → 크다 50%라 60% 미만 → '의견 갈림'
 */
export function overallFromRatio(ratio: ReviewSummary["sizeFit"]["ratio"]): ReviewSummary["sizeFit"]["overall"] {
  const total = ratio.small + ratio.true + ratio.large;
  if (total < SIZE_MIN_MENTIONS) return "언급 없음";
  if (ratio.small / total >= SIZE_MAJORITY) return "작게 느껴짐";
  if (ratio.true / total >= SIZE_MAJORITY) return "정사이즈";
  if (ratio.large / total >= SIZE_MAJORITY) return "크게 느껴짐";
  return "의견 갈림";
}
const STRETCHES = ["있음", "약간", "없음", "언급 없음"] as const;
const CONFIDENCES = ["높음", "보통", "낮음"] as const;
const PARTS = ["어깨", "가슴", "기장", "소매", "허리", "허벅지", "밑위", "밑단"];

const pick = <T extends string>(v: unknown, list: readonly T[], dflt: T): T =>
  list.find((x) => typeof v === "string" && v.startsWith(x)) ?? dflt;
const strs = (v: unknown, max = 3) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 80)).slice(0, max) : [];
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);

/**
 * AI가 돌려준 JSON을 화면에 쓸 수 있는 ReviewSummary로 정리한다.
 * 모르는 값은 기본값으로 바꾸고, 문장 길이와 개수를 자른다(check-data 규칙과 같은 범위).
 */
export function toReviewSummary(raw: unknown, productId: string, collectedAt: string): ReviewSummary {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const sf = (r.sizeFit && typeof r.sizeFit === "object" ? r.sizeFit : {}) as Record<string, unknown>;
  const ratio = (sf.ratio && typeof sf.ratio === "object" ? sf.ratio : {}) as Record<string, unknown>;
  const mq = (r.materialQuality && typeof r.materialQuality === "object" ? r.materialQuality : {}) as Record<string, unknown>;
  const byPart = Array.isArray(sf.byPart)
    ? sf.byPart
        .map((b) => (b && typeof b === "object" ? (b as Record<string, unknown>) : {}))
        .filter((b) => typeof b.part === "string" && PARTS.includes(b.part) && typeof b.note === "string" && b.note.trim())
        .map((b) => ({ part: b.part as string, note: (b.note as string).trim().slice(0, 80) }))
        .slice(0, 4)
    : [];
  const reviewCount = typeof r.reviewCount === "number" && r.reviewCount > 0 ? Math.round(r.reviewCount) : null;
  const oneLine = typeof r.oneLine === "string" ? r.oneLine.trim().slice(0, 160) : "";
  const sizeRatio = { small: count(ratio.small), true: count(ratio.true), large: count(ratio.large) };
  return {
    productId,
    reviewCount,
    ...(oneLine ? { oneLine } : {}),
    sizeFit: {
      // 딱지는 AI가 고른 값(sf.overall)을 쓰지 않고 개수로 계산한다
      overall: overallFromRatio(sizeRatio),
      ratio: sizeRatio,
      byPart,
      stretch: pick(sf.stretch, STRETCHES, "언급 없음"),
    },
    materialQuality: { pros: strs(mq.pros), cons: strs(mq.cons) },
    cautions: strs(r.cautions),
    confidence: pick(r.confidence, CONFIDENCES, reviewCount === null ? "보통" : reviewCount >= 30 ? "높음" : reviewCount >= 10 ? "보통" : "낮음"),
    source: { description: "편집자가 모은 리뷰를 AI로 요약하고 사람이 확인한 내용", collectedAt },
  };
}

/** 회원 리뷰만 있고 편집자 요약이 없는 상품의 출처 문구(이 경우 AI 요약 표시를 붙이지 않는다) */
export const MEMBER_ONLY_SOURCE = "FIT MAP 회원이 남긴 사이즈 느낌을 센 결과";

/** 회원 리뷰의 사이즈 느낌 개수 */
export type MemberCounts = ReviewSummary["sizeFit"]["ratio"];

/**
 * 아직 요약에 들어가지 않은 회원 리뷰의 사이즈 느낌 개수를 화면에 보일 요약에 더한다(AI 없이 개수만).
 * - 요약에 개수가 있으면 더하고 딱지를 다시 센다
 * - 요약에 개수가 없고 딱지가 '언급 없음'이면 회원 개수로 딱지를 센다
 * - 요약에 개수 없이 편집자가 직접 정한 딱지는 그대로 두고, 막대만 회원 개수로 보여준다
 * - 요약이 없으면 회원 개수만으로 작은 요약을 만든다
 */
export function withMemberReviews(base: ReviewSummary | null, productId: string, counts: MemberCounts | undefined): ReviewSummary | null {
  const n = counts ? counts.small + counts.true + counts.large : 0;
  if (!counts || n === 0) return base;
  if (!base) {
    return {
      productId,
      reviewCount: n,
      sizeFit: { overall: overallFromRatio(counts), ratio: { ...counts }, byPart: [], stretch: "언급 없음" },
      materialQuality: { pros: [], cons: [] },
      cautions: [],
      confidence: n >= 30 ? "높음" : n >= 10 ? "보통" : "낮음",
      source: { description: MEMBER_ONLY_SOURCE, collectedAt: null },
    };
  }
  const r = base.sizeFit.ratio;
  const baseTotal = r.small + r.true + r.large;
  const ratio = { small: r.small + counts.small, true: r.true + counts.true, large: r.large + counts.large };
  const keepLabel = baseTotal === 0 && base.sizeFit.overall !== "언급 없음";
  return {
    ...base,
    reviewCount: base.reviewCount === null ? null : base.reviewCount + n,
    sizeFit: { ...base.sizeFit, ratio, overall: keepLabel ? base.sizeFit.overall : overallFromRatio(ratio) },
  };
}
