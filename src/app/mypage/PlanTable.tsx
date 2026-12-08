"use client";
import type { ReactNode } from "react";
import { PLAN_LIST, billingLabel, compareLabel, priceLabel, refLimitLabel } from "@/lib/grade";
import type { Plan, PlanId } from "@/lib/grade";

const ROWS: { label: string; value: (p: Plan) => string }[] = [
  { label: "가격", value: priceLabel },
  { label: "결제 방식", value: billingLabel },
  { label: "기준 의류 등록", value: refLimitLabel },
  { label: "핏 비교", value: compareLabel },
  { label: "주요 대상", value: (p) => p.audience },
];

/** 요금제 비교표(값은 grade.ts PLANS). 지금 적용 중인 요금제 열을 강조. action이 있으면 맨 아래 줄에 요금제별 버튼 */
export default function PlanTable({ current, action }: { current: PlanId | null; action?: (p: Plan) => ReactNode }) {
  const on = (p: Plan) => (p.id === current ? "bg-emerald-50" : "");
  return (
    <table className="w-full table-fixed border-collapse text-left text-xs">
      <thead>
        <tr className="border-b border-neutral-900">
          <th className="w-[4.5rem] py-2 font-semibold text-neutral-500">구분</th>
          {PLAN_LIST.map((p) => (
            <th key={p.id} className={`px-1.5 py-2 text-sm font-bold ${on(p)}`}>
              {p.name}
              {p.id === current ? <span className="block text-[11px] font-normal text-emerald-600">이용 중</span> : null}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r.label} className="border-b border-neutral-100 align-top">
            <th className="py-2.5 font-normal text-neutral-500">{r.label}</th>
            {PLAN_LIST.map((p) => (
              <td key={p.id} className={`break-keep px-1.5 py-2.5 ${on(p)} ${r.label === "가격" ? "font-semibold" : ""}`}>
                {r.value(p)}
              </td>
            ))}
          </tr>
        ))}
        {action ? (
          <tr className="align-top">
            <td />
            {PLAN_LIST.map((p) => (
              <td key={p.id} className={`px-1.5 py-2.5 ${on(p)}`}>
                {action(p)}
              </td>
            ))}
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}
