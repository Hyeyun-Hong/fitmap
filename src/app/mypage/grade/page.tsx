"use client";
import { useState } from "react";
import Header from "@/components/Header";
import TierTable from "../TierTable";
import Link from "next/link";
import { setTier, useTier } from "@/lib/storage";
import { useAccount } from "@/lib/auth";
import { GUEST_MONTHLY_COMPARE_LIMIT, formatPrice, tierById } from "@/lib/grade";
import type { Tier, TierId } from "@/lib/grade";

export default function GradePage() {
  const tier = useTier();
  const account = useAccount();
  const guest = account !== undefined && account?.mode !== "member";
  // 결제 안내를 띄운 유료 등급. 결제 기능은 아직 없어서 "결제하기"는 흐름만 보여준다(목업)
  const [paying, setPaying] = useState<Tier | null>(null);
  const [notice, setNotice] = useState("");

  const change = (id: TierId) => {
    const next = tierById(id);
    if (next.monthlyPrice > 0) return setPaying(next);
    setTier(next.id);
    setNotice(`${next.name} 등급으로 변경했어요.`);
  };

  const pay = () => {
    if (!paying) return;
    setTier(paying.id);
    setNotice(`${paying.name} 등급으로 변경했어요. 체험용 화면이라 실제 결제는 되지 않았어요.`);
    setPaying(null);
  };

  return (
    <main className="flex-1">
      <Header title="등급 기준 조회 및 변경" back="/mypage" />
      <div className="space-y-4 px-5 py-5">
        <p className="text-sm text-neutral-500">
          등급에 따라 등록할 수 있는 기준 옷 수와 한 달 동안 쓸 수 있는 핏 비교 횟수가 달라져요. 핏 비교 횟수는 상의와 하의를 합쳐서 세고, 매월 1일에 다시 채워져요.
        </p>
        {guest ? (
          <p className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            지금은 비회원이라 등급과 상관없이 핏 비교를 한 달 {GUEST_MONTHLY_COMPARE_LIMIT}회까지 할 수 있어요.{" "}
            <Link href="/login?next=/mypage/grade" className="font-semibold underline">
              로그인하면 등급 한도가 적용돼요 ›
            </Link>
          </p>
        ) : null}
        {tier === null ? null : <TierTable current={tier.id} onChange={change} />}
        {notice ? <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p> : null}
        <p className="text-xs leading-relaxed text-neutral-400">
          유료 등급은 결제 후 바로 적용돼요. 등급을 낮춰도 이미 등록한 기준 옷은 지워지지 않지만, 한도보다 많으면 새로 등록할 수 없어요.
        </p>
      </div>

      {paying ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setPaying(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-title"
            className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <p id="pay-title" className="text-base font-bold">
              결제가 필요한 등급이에요.
            </p>
            <p className="mt-1 text-sm text-neutral-600">결제 페이지로 이동할까요?</p>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-neutral-50 p-4">
              <span className="font-semibold">{paying.name}</span>
              <span className="font-bold">월 {formatPrice(paying.monthlyPrice)}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setPaying(null)} className="rounded-xl border border-neutral-300 py-3 text-sm font-bold">
                취소
              </button>
              <button onClick={pay} className="rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white">
                결제하기
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
