import { similarityGrade, type SimilarityGrade } from "@/lib/fit";

/** 등급별 색: 배지 배경·글자, 큰 숫자 글자 */
const TONE: Record<SimilarityGrade, { badge: string; text: string }> = {
  "매우 비슷": { badge: "bg-emerald-50 text-emerald-700", text: "text-emerald-600" },
  비슷: { badge: "bg-amber-50 text-amber-700", text: "text-amber-600" },
  "차이 있음": { badge: "bg-rose-50 text-rose-600", text: "text-rose-500" },
};

/** "유사도 71% · 비슷"처럼 점수와 등급을 함께 보여준다. 등급은 fit.ts의 similarityGrade */
export default function SimilarityBadge({ value }: { value: number | null | undefined }) {
  const grade = similarityGrade(value);
  if (grade === null) return null;
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[grade].badge}`}>
      유사도 {simLabel(value)}
    </span>
  );
}

/** 점수와 등급을 함께: "71% · 비슷". 점수가 없으면 "-" */
export const simLabel = (v: number | null | undefined) => {
  const grade = similarityGrade(v);
  return grade === null ? "-" : `${v}% · ${grade}`;
};

/** 큰 숫자로 보여줄 때 쓰는 글자색(등급별) */
export const simText = (v: number | null | undefined) => {
  const grade = similarityGrade(v);
  return grade === null ? "text-neutral-400" : TONE[grade].text;
};
