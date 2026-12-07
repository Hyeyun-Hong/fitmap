import type { ComparisonResult } from "@/types/fitmap";
import { closeSizesText } from "@/lib/prompts";

/** 추천 사이즈와 핏 유사도가 가까운 사이즈가 있으면 함께 안내한다(fit.ts의 closeSizes) */
export default function CloseSizesNote({ result, className = "" }: { result: ComparisonResult; className?: string }) {
  const text = closeSizesText(result);
  if (!text) return null;
  return <p className={`rounded-lg bg-white px-3 py-2 text-sm font-semibold text-neutral-800 ${className}`}>{text}</p>;
}
