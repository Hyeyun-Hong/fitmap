"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { GUEST, PLANS, compareKey, dateLabel } from "@/lib/grade";
import { startCompare } from "@/lib/storage";
import { usePlan } from "@/lib/usePlan";
import { similarityGrade } from "@/lib/fit";
import { simText } from "./SimilarityBadge";

/**
 * 핏 비교 잠금. "핏 비교하기"를 누르기 전에는 유사도와 남은 횟수만 보여주고,
 * 누르면 비교 횟수를 1회 쓰고 children(추천 사이즈 · 차이표 · 트레이싱지 · AI 분석)을 연다.
 * 같은 기준 옷으로 이미 연 비교는 바로 열고 횟수를 줄이지 않는다. 기준 옷을 바꾸면 새 비교로 보고 1회 차감한다.
 * 회원은 요금제(비기너 최초 3회 → 핏 패스, 프리미엄 무제한), 비회원은 평생 1회. 계산은 grade.ts · storage.ts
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
  const plan = usePlan();
  const pathname = usePathname();
  if (plan === null) return null;
  const key = compareKey(productId, refId);
  if (plan.isOpened(key)) return <>{children}</>;

  const { member, status, compareLeft: left } = plan;
  const blocked = left !== null && left <= 0;
  // 회원이 쓸 수 있는 핏 패스 중 가장 빠른 만료일
  const passExpiry = member && status.activePasses.length > 0 ? dateLabel(status.activePasses[0].expiresAt) : null;
  const upgrade = (
    <Link href="/mypage/grade" className="mt-1 block font-semibold text-emerald-700 underline">
      {PLANS.pass.name}/{PLANS.premium.name}으로 계속 비교하기 ›
    </Link>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-neutral-500">핏 유사도</p>
          <p className={`text-3xl font-bold ${simText(similarity)}`}>{similarity === null ? "-" : `${similarity}%`}</p>
          {similarityGrade(similarity) ? <p className={`text-xs font-semibold ${simText(similarity)}`}>{similarityGrade(similarity)}</p> : null}
        </div>
        <p className="text-right text-xs text-neutral-500">
          {member ? "남은 핏 비교" : "비회원 남은 핏 비교"}
          <span className="block text-base font-bold text-neutral-900">{left === null ? "무제한" : `${left}회`}</span>
          {passExpiry ? <span className="block text-[11px]">{PLANS.pass.name} {passExpiry}까지</span> : null}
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
          비회원 무료 핏 비교 {GUEST.compares}회를 사용했어요.{" "}
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-emerald-700 underline">
            로그인하고 계속 비교하기 ›
          </Link>
        </p>
      ) : blocked ? (
        <div className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          {status.passState === "expired" && status.lastPassExpiresAt ? (
            <p>
              {PLANS.pass.name} 유효기간({dateLabel(status.lastPassExpiresAt)})이 지났어요. 다시 구매하기 전까지는 비교할 수 없어요. 등록한 기준 옷은 그대로 볼 수 있어요.
            </p>
          ) : status.passState === "exhausted" ? (
            <p>{PLANS.pass.name} 횟수를 모두 사용했어요. 다시 구매하기 전까지는 비교할 수 없어요. 등록한 기준 옷은 그대로 볼 수 있어요.</p>
          ) : (
            <p>무료 핏 비교 {PLANS.beginner.compares}회를 모두 사용했어요. 등록한 기준 옷은 그대로 볼 수 있어요.</p>
          )}
          {upgrade}
        </div>
      ) : (
        <p className="text-[11px] text-neutral-400">누르면 추천 사이즈, 부위별 차이, 트레이싱지 겹쳐 보기, AI 비교 분석을 볼 수 있어요. 같은 기준 옷으로 이미 비교한 상품은 다시 차감되지 않고, 기준 옷을 바꾸면 1회 차감돼요.</p>
      )}
    </div>
  );
}
