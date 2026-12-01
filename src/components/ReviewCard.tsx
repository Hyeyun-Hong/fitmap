import type { ReviewSummary } from "@/types/fitmap";

const OVERALL_TONE: Record<string, string> = {
  "작게 느껴짐": "bg-sky-50 text-sky-700",
  정사이즈: "bg-emerald-50 text-emerald-700",
  "크게 느껴짐": "bg-rose-50 text-rose-700",
  "의견 갈림": "bg-amber-50 text-amber-700",
};

export default function ReviewCard({ review }: { review: ReviewSummary | null }) {
  // 리뷰 분석 데이터가 없는 상품은 영역 자체를 숨긴다(CLAUDE.md AI 규칙)
  if (!review) return null;
  const r = review.sizeFit.ratio;
  const total = r.small + r.true + r.large;
  const { pros, cons } = review.materialQuality;
  const showSize = review.sizeFit.overall !== "언급 없음" || review.sizeFit.stretch !== "언급 없음" || total > 0 || review.sizeFit.byPart.length > 0;
  return (
    <section className="space-y-3 rounded-xl border border-neutral-200 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">리뷰 요약</h3>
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
      <p className="text-[11px] text-neutral-400">
        {review.source.description}
        {review.source.collectedAt ? ` · 정리일 ${review.source.collectedAt}` : ""}
      </p>
    </section>
  );
}
