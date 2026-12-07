import Link from "next/link";
import type { SizeComparison } from "@/types/fitmap";
import { SIMILARITY_ONE_LINER, fitSummary } from "@/lib/prompts";
import { similarityGrade } from "@/lib/fit";
import { simText } from "./SimilarityBadge";

/** 핏 비교 결론: 사이즈 · 핏 유사도 · 한 줄 요약 · 유사도 기준 */
export default function FitVerdict({ size, recommended }: { size: SizeComparison; recommended: boolean }) {
  const summary = fitSummary(size.diffs);
  const grade = similarityGrade(size.similarity);
  const low = grade === "차이 있음";
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-neutral-500">{recommended ? "추천 사이즈" : "선택한 사이즈"}</p>
          <p className="text-3xl font-bold">{size.sizeLabel}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-neutral-500">핏 유사도</p>
          <p className={`text-3xl font-bold ${simText(size.similarity)}`}>{size.similarity === null ? "-" : `${size.similarity}%`}</p>
          {grade ? <p className={`text-xs font-semibold ${simText(size.similarity)}`}>{grade}</p> : null}
        </div>
      </div>
      <Link href="/settings/about#similarity" className="mt-1 block text-right text-[11px] leading-snug text-neutral-400">
        {SIMILARITY_ONE_LINER} <span className="underline">계산법</span>
      </Link>
      {summary ? (
        <p className="mt-3 rounded-lg bg-white px-3 py-2.5 text-[15px] font-semibold leading-snug">
          {summary}
        </p>
      ) : null}
      {low ? <p className="mt-2 text-xs text-neutral-600">유사도가 낮아요. 기준 옷과 핏이 다른 옷일 수 있어요.</p> : null}
    </div>
  );
}
