import type { ReviewSummary } from "@/types/fitmap";
import { MEMBER_ONLY_SOURCE } from "@/lib/prompts";

const OVERALL_TONE: Record<string, string> = {
  "작게 느껴짐": "bg-sky-50 text-sky-700",
  정사이즈: "bg-emerald-50 text-emerald-700",
  "크게 느껴짐": "bg-rose-50 text-rose-700",
  "의견 갈림": "bg-amber-50 text-amber-700",
};

/**
 * 리뷰 요약. memberCount: 요약에 더해진, 아직 AI 요약에 들어가지 않은 회원 리뷰 수(사이즈 느낌 개수만 반영)
 */
export default function ReviewCard({ review, memberCount = 0 }: { review: ReviewSummary | null; memberCount?: number }) {
  // 리뷰 분석 데이터가 없는 상품은 영역 자체를 숨긴다(CLAUDE.md AI 규칙)
  if (!review) return null;
  // 회원 리뷰 개수만 있는 요약은 AI가 만든 문장이 없으니 'AI 생성' 표시를 붙이지 않는다
  const aiMade = review.source.description !== MEMBER_ONLY_SOURCE;
  const footer = [
    aiMade ? null : review.source.description,
    review.source.collectedAt ? `기준일 ${review.source.collectedAt}` : null,
    aiMade && memberCount > 0 ? `FIT MAP 회원 리뷰 ${memberCount}개의 사이즈 느낌을 더했어요` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const r = review.sizeFit.ratio;
  const total = r.small + r.true + r.large;
  const { pros, cons } = review.materialQuality;
  const showSize = review.sizeFit.overall !== "언급 없음" || review.sizeFit.stretch !== "언급 없음" || total > 0 || review.sizeFit.byPart.length > 0;
  return (
    <section className="space-y-3 rounded-xl border border-neutral-200 p-4">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          리뷰 요약
          {aiMade ? <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">AI 생성</span> : null}
        </h3>
        {review.reviewCount !== null ? (
          <span className="text-[11px] text-neutral-400">
            리뷰 {review.reviewCount}개 · 신뢰도 {review.confidence}
          </span>
        ) : null}
      </div>
      {review.oneLine ? <p className="text-[15px] font-semibold leading-snug">{review.oneLine}</p> : null}
      {showSize ? (
        <div>
          <div className="flex flex-wrap gap-1.5">
            {review.sizeFit.overall !== "언급 없음" ? (
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${OVERALL_TONE[review.sizeFit.overall] ?? ""}`}>{review.sizeFit.overall}</span>
            ) : null}
            {review.sizeFit.stretch !== "언급 없음" ? (
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">신축성 {review.sizeFit.stretch}</span>
            ) : null}
          </div>
          {total > 0 ? (
            <div className="my-2">
              <div className="flex h-2 overflow-hidden rounded-full bg-neutral-100">
                <div className="bg-sky-400" style={{ width: `${(r.small / total) * 100}%` }} />
                <div className="bg-emerald-500" style={{ width: `${(r.true / total) * 100}%` }} />
                <div className="bg-rose-400" style={{ width: `${(r.large / total) * 100}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
                <span>작아요 {Math.round((r.small / total) * 100)}%</span>
                <span>정사이즈 {Math.round((r.true / total) * 100)}%</span>
                <span>커요 {Math.round((r.large / total) * 100)}%</span>
              </div>
            </div>
          ) : null}
          {review.sizeFit.byPart.map((b) => (
            <p key={b.part} className="mt-1 text-sm text-neutral-600">
              {b.part}: {b.note}
            </p>
          ))}
        </div>
      ) : null}
      {pros.length || cons.length ? (
        <div>
          <p className="text-xs font-semibold text-neutral-500">소재·품질</p>
          {pros.map((t) => (
            <p key={t} className="text-sm">+ {t}</p>
          ))}
          {cons.map((t) => (
            <p key={t} className="text-sm text-neutral-600">- {t}</p>
          ))}
        </div>
      ) : null}
      {review.cautions.length ? (
        <div>
          <p className="text-xs font-semibold text-neutral-500">구매 시 주의사항</p>
          {review.cautions.map((t) => (
            <p key={t} className="text-sm">· {t}</p>
          ))}
        </div>
      ) : null}
      {review.confidence === "낮음" ? <p className="text-xs text-neutral-400">리뷰가 적어 참고용이에요.</p> : null}
      {/* 출처 문장은 AI 요약에서는 보여주지 않고(데이터에는 남김) 기준일만 둔다. 회원 리뷰 개수만으로 만든 요약은 그 사실을 적는다 */}
      {footer ? <p className="text-[11px] leading-relaxed text-neutral-400">{footer}</p> : null}
    </section>
  );
}
