"use client";
import Header from "@/components/Header";
import TierTable from "../TierTable";
import { setTier, useTier } from "@/lib/storage";

export default function GradePage() {
  const tier = useTier();
  return (
    <main className="flex-1">
      <Header title="등급 기준" back="/mypage" />
      <div className="space-y-4 px-5 py-5">
        <p className="text-sm text-neutral-500">
          등급에 따라 등록할 수 있는 기준 옷 수와 한 달 동안 쓸 수 있는 핏 비교 횟수가 달라져요. 핏 비교 횟수는 상의와 하의를 합쳐서 세고, 매월 1일에 다시 채워져요.
        </p>
        {tier === null ? null : <TierTable current={tier.id} onChange={setTier} />}
        <p className="text-xs leading-relaxed text-neutral-400">
          지금은 체험용 화면이라 결제 없이 등급만 바뀌어요. 등급을 낮춰도 이미 등록한 기준 옷은 지워지지 않지만, 한도보다 많으면 새로 등록할 수 없어요.
        </p>
      </div>
    </main>
  );
}
