"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { compareKey, formatLimit, isCompared, remainingCompares, tierFor } from "@/lib/grade";
import { startCompare, useCompareUsage, useTier } from "@/lib/storage";
import { useAccount } from "@/lib/auth";
import { similarityGrade } from "@/lib/fit";
import { simText } from "./SimilarityBadge";

/**
 * 핏 비교 잠금. "핏 비교하기"를 누르기 전에는 유사도와 남은 횟수만 보여주고,
 * 누르면 월 비교 횟수를 1회 쓰고 children(추천 사이즈 · 차이표 · 트레이싱지 · AI 분석)을 연다.
 * 이번 달에 같은 기준 옷으로 이미 비교한 상품은 바로 열고 횟수를 줄이지 않는다.
 * 기준 옷을 바꾸면 새 비교로 보고 1회 차감한다. 비회원은 등급과 상관없이 월 5회. 계산은 grade.ts · storage.ts
 */
export default function CompareGate({
  productId,
  refId,
  similarity,
  children,
}: {
  productId: string;
  refId?: string;
  similarity: number | null;
  children: ReactNode;
}) {
  const savedTier = useTier();
  const usage = useCompareUsage();
  const account = useAccount();
  const pathname = usePathname();
  if (savedTier === null || usage === null || account === undefined) return null;
  const key = compareKey(productId, refId);
  if (isCompared(usage, key)) return <>{children}</>;
  const member = account?.mode === "member";
  const tier = tierFor(savedTier, member);

  const left = remainingCompares(tier, usage);
  const blocked = left !== null && left <= 0;

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-neutral-500">핏 유사도</p>
          <p className={`text-3xl font-bold ${simText(similarity)}`}>{similarity === null ? "-" : `${similarity}%`}</p>
          {similarityGrade(similarity) ? <p className={`text-xs font-semibold ${simText(similarity)}`}>{similarityGrade(similarity)}</p> : null}
        </div>
        <p className="text-right text-xs text-neutral-500">
          이번 달 남은 핏 비교
          <span className="block text-base font-bold text-neutral-900">{left === null ? "무제한" : `${left}/${formatLimit(tier.monthlyCompareLimit, "회")}`}</span>
        </p>
      </div>
      <button
        onClick={() => startCompare(key, member)}
        disabled={blocked}
        className="w-full rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white disabled:bg-neutral-300"
      >
        핏 비교하기
      </button>
      {blocked && !member ? (
        <p className="text-xs leading-relaxed text-neutral-600">
          비회원은 한 달에 핏 비교를 {formatLimit(tier.monthlyCompareLimit, "회")}까지 할 수 있어요. 다음 달 1일에 다시 채워져요.{" "}
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-emerald-700 underline">
            로그인하면 {formatLimit(savedTier.monthlyCompareLimit, "회")}까지 비교할 수 있어요 ›
          </Link>
        </p>
      ) : blocked ? (
        <p className="text-xs leading-relaxed text-neutral-600">
          이번 달 핏 비교 {formatLimit(tier.monthlyCompareLimit, "회")}를 모두 사용했어요. 다음 달 1일에 다시 채워져요.{" "}
          <Link href="/mypage/grade" className="font-semibold text-emerald-700 underline">
            등급을 올리면 더 많이 비교할 수 있어요 ›
          </Link>
        </p>
      ) : (
        <p className="text-[11px] text-neutral-400">누르면 추천 사이즈, 부위별 차이, 트레이싱지 겹쳐 보기, AI 비교 분석을 볼 수 있어요. 같은 기준 옷으로 이번 달에 비교한 상품은 다시 차감되지 않고, 기준 옷을 바꾸면 1회 차감돼요.</p>
      )}
    </div>
  );
}
