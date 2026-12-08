"use client";
import Link from "next/link";
import { GUEST, PLANS, dateLabel, priceLabel, refsReadOnly } from "@/lib/grade";
import { useReferences } from "@/lib/storage";
import { usePlan } from "@/lib/usePlan";

/** 마이페이지 요금제 카드: 지금 요금제, 기준 의류 등록 현황, 남은 핏 비교, 만료일(핏 패스)·다음 결제일(프리미엄) */
export default function PlanCard() {
  const plan = usePlan();
  const refs = useReferences();

  return (
    <div className="rounded-2xl bg-neutral-900 p-5 text-white">
      <p className="text-xs text-neutral-400">내 요금제</p>
      {plan === null || refs === null ? (
        <div className="h-[156px]" />
      ) : (
        (() => {
          const { status, member } = plan;
          const p = status.plan;
          const readOnly = refsReadOnly(plan.compareLeft, plan.refLimit, refs);
          const expiry =
            !member ? { label: "만료일", value: "없음" }
            : p.id === "premium" && status.nextBillingAt ? { label: "다음 결제일", value: dateLabel(status.nextBillingAt) }
            : status.activePasses.length > 0 ? { label: "만료일", value: dateLabel(status.activePasses[0].expiresAt) }
            : status.passState === "expired" && status.lastPassExpiresAt ? { label: "만료일", value: `${dateLabel(status.lastPassExpiresAt)} 만료` }
            : status.passState === "exhausted" && status.lastPassExpiresAt ? { label: "만료일", value: dateLabel(status.lastPassExpiresAt) }
            : { label: "만료일", value: "없음" };
          const items = [
            {
              label: "기준 옷",
              value: plan.refLimit === null ? `${refs.length}개 · 무제한` : refs.length > plan.refLimit ? `${refs.length}개 · 조회만` : `${refs.length}/${plan.refLimit}개`,
            },
            {
              label: "남은 핏 비교",
              value: plan.compareLeft === null ? "무제한" : member ? `${plan.compareLeft}회` : `${plan.compareLeft}/${GUEST.compares}회`,
            },
            expiry,
          ];
          // 안내 한 줄: 만료·소진·무료 소진, 읽기 전용
          const notes: string[] = [];
          if (member && p.id === "beginner") {
            if (status.passState === "expired" && status.lastPassExpiresAt) notes.push(`${PLANS.pass.name}가 ${dateLabel(status.lastPassExpiresAt)}에 만료됐어요.`);
            else if (status.passState === "exhausted") notes.push(`${PLANS.pass.name} 횟수를 모두 사용했어요.`);
            else if (status.freeLeft === 0) notes.push(`무료 핏 비교 ${PLANS.beginner.compares}회를 모두 사용했어요.`);
          }
          if (readOnly) notes.push(plan.compareLeft === 0 ? "남은 핏 비교가 없어 기준 옷은 조회만 할 수 있어요. 등록한 옷은 지워지지 않아요." : `기준 옷이 한도(${plan.refLimit}개)보다 많아 조회만 할 수 있어요.`);
          return (
            <>
              <div className="mt-1 flex items-end justify-between">
                <p className="text-2xl font-bold">{p.name}</p>
                <p className="text-sm text-neutral-300">{priceLabel(p)}</p>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {items.map((it) => (
                  <div key={it.label} className="rounded-xl bg-neutral-800 px-1 py-2">
                    <dt className="text-[11px] text-neutral-400">{it.label}</dt>
                    <dd className="mt-0.5 text-sm font-bold">{it.value}</dd>
                  </div>
                ))}
              </dl>
              {member && status.activePasses.length > 1 ? (
                <ul className="mt-3 space-y-0.5 text-[11px] text-neutral-300">
                  {status.activePasses.map((b) => (
                    <li key={b.purchasedAt}>
                      {PLANS.pass.name} {b.remaining}회 · {dateLabel(b.expiresAt)}까지
                    </li>
                  ))}
                </ul>
              ) : null}
              {member && p.id !== "premium" && status.freeLeft > 0 && status.passLeft > 0 ? (
                <p className="mt-2 text-[11px] text-neutral-400">
                  무료 {status.freeLeft}회 + {PLANS.pass.name} {status.passLeft}회 (무료부터 차감돼요)
                </p>
              ) : null}
              {notes.map((n) => (
                <p key={n} className="mt-2 text-[11px] leading-relaxed text-amber-300">
                  {n}
                </p>
              ))}
              {!member ? (
                <p className="mt-3 text-[11px] leading-relaxed text-neutral-400">
                  비회원은 기준 옷 {GUEST.refLimit}개(FIT MAP 상품에서 불러온 옷만), 핏 비교 {GUEST.compares}회까지 쓸 수 있어요. 로그인하면 요금제 한도를 따라요.
                </p>
              ) : null}
              <Link href="/mypage/grade" className="mt-4 inline-block rounded-full border border-neutral-600 px-3 py-1.5 text-xs text-neutral-200">
                요금제 조회 및 변경 ›
              </Link>
            </>
          );
        })()
      )}
    </div>
  );
}
