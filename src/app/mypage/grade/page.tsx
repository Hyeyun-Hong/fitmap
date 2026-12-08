"use client";
import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import PlanTable from "../PlanTable";
import { endPremium, purchasePass, startPremium } from "@/lib/storage";
import { usePlan } from "@/lib/usePlan";
import { GUEST, PLANS, billingLabel, priceLabel } from "@/lib/grade";
import type { Plan } from "@/lib/grade";

/** 요금제 조회 및 변경. 결제 기능은 아직 없어서 "결제하기"는 흐름만 보여주고 상태만 저장한다(목업) */
export default function PlanPage() {
  const plan = usePlan();
  const [paying, setPaying] = useState<Plan | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState("");

  const pay = () => {
    if (!paying) return;
    if (paying.id === "pass") purchasePass();
    else startPremium();
    setNotice(`${paying.name} ${paying.id === "pass" ? "구매" : "구독"}가 완료됐어요. 체험용 화면이라 실제 결제는 되지 않았어요.`);
    setPaying(null);
  };

  const cancel = () => {
    endPremium();
    setNotice(`${PLANS.premium.name} 구독을 해지했어요.`);
    setCancelling(false);
  };

  const premium = plan?.status.plan.id === "premium";
  const btn = "w-full rounded-lg py-2 text-[11px] font-bold";
  const action = (p: Plan) => {
    if (!plan) return null;
    if (p.id === "beginner") return <p className="text-[11px] text-neutral-400">가입하면 기본 제공</p>;
    if (!plan.member) {
      return (
        <Link href="/login?next=/mypage/grade" className={`${btn} block border border-neutral-300 text-center`}>
          로그인 후 이용
        </Link>
      );
    }
    if (p.id === "pass") {
      return premium ? (
        <p className="text-[11px] text-neutral-400">{PLANS.premium.name} 이용 중에는 필요 없어요</p>
      ) : (
        <button onClick={() => setPaying(p)} className={`${btn} bg-neutral-900 text-white`}>
          {plan.status.passState === "none" ? "구매하기" : "추가 구매"}
        </button>
      );
    }
    return premium ? (
      <button onClick={() => setCancelling(true)} className={`${btn} border border-neutral-300`}>
        구독 해지
      </button>
    ) : (
      <button onClick={() => setPaying(p)} className={`${btn} bg-neutral-900 text-white`}>
        구독하기
      </button>
    );
  };

  return (
    <main className="flex-1">
      <Header title="요금제 조회 및 변경" back="/mypage" />
      <div className="space-y-4 px-5 py-5">
        <p className="text-sm text-neutral-500">
          처음에는 {PLANS.beginner.name}로 핏 비교를 {PLANS.beginner.compares}회 무료로 해 볼 수 있어요. 가끔 쓰면 {PLANS.pass.name}, 자주 쓰면 {PLANS.premium.name}를 골라 주세요.
        </p>
        {plan && !plan.member ? (
          <p className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            지금은 비회원이라 요금제와 상관없이 기준 옷 {GUEST.refLimit}개(FIT MAP 상품에서 불러온 옷만), 핏 비교 {GUEST.compares}회까지 이용할 수 있어요.{" "}
            <Link href="/login?next=/mypage/grade" className="font-semibold underline">
              로그인하면 요금제가 적용돼요 ›
            </Link>
          </p>
        ) : null}
        {plan === null ? null : <PlanTable current={plan.member ? plan.status.plan.id : null} action={action} />}
        {notice ? <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p> : null}
        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-neutral-400">
          <li>
            {PLANS.pass.name}는 살 때마다 {PLANS.pass.compares}회가 더해져요. 새로 산 {PLANS.pass.compares}회는 구매일부터 {PLANS.pass.validMonths}개월, 이전에 남은 횟수는 원래 만료일까지 쓸 수 있어요.
          </li>
          <li>
            {PLANS.pass.name}가 만료되거나 횟수를 다 쓰면, 등록한 기준 옷은 지워지지 않고 읽기 전용(조회만 가능)으로 남아요. 다시 구매하면 비교와 수정을 할 수 있어요.
          </li>
          <li>무료 비교는 {PLANS.pass.name}보다 먼저 차감돼요.</li>
        </ul>
      </div>

      {paying ? (
        <Sheet onClose={() => setPaying(null)} title="결제가 필요한 요금제예요.">
          <p className="mt-1 text-sm text-neutral-600">결제 페이지로 이동할까요?</p>
          <div className="mt-4 rounded-xl bg-neutral-50 p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{paying.name}</span>
              <span className="font-bold">{priceLabel(paying)}</span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">{billingLabel(paying)}</p>
            {paying.id === "pass" && plan && plan.status.passLeft > 0 ? (
              <p className="mt-2 text-xs text-neutral-600">
                지금 남은 {PLANS.pass.name} {plan.status.passLeft}회는 원래 만료일까지 그대로 쓸 수 있어요.
              </p>
            ) : null}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button onClick={() => setPaying(null)} className="rounded-xl border border-neutral-300 py-3 text-sm font-bold">
              취소
            </button>
            <button onClick={pay} className="rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white">
              결제하기
            </button>
          </div>
        </Sheet>
      ) : null}

      {cancelling ? (
        <Sheet onClose={() => setCancelling(false)} title={`${PLANS.premium.name} 구독을 해지할까요?`}>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">
            해지하면 남은 {PLANS.pass.name}가 있으면 {PLANS.pass.name}로, 없으면 {PLANS.beginner.name}로 돌아가요. 한도보다 많이 등록한 기준 옷은 지워지지 않고 읽기 전용으로 남아요.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button onClick={() => setCancelling(false)} className="rounded-xl border border-neutral-300 py-3 text-sm font-bold">
              취소
            </button>
            <button onClick={cancel} className="rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white">
              해지하기
            </button>
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <p id="sheet-title" className="text-base font-bold">
          {title}
        </p>
        {children}
      </div>
    </div>
  );
}
