"use client";
import { TIERS, formatLimit, formatPrice } from "@/lib/grade";
import type { TierId } from "@/lib/grade";

/** 4개 등급 비교표. 현재 등급은 강조. onChange가 있으면 등급마다 변경 버튼(목업, 결제 없음) */
export default function TierTable({ current, onChange }: { current: TierId | null; onChange?: (id: TierId) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-neutral-900 text-neutral-500">
            <th className="py-2 font-semibold">등급</th>
            <th className="py-2 text-right font-semibold">월 요금</th>
            <th className="py-2 text-right font-semibold">기준 옷(상·하 각)</th>
            <th className="py-2 text-right font-semibold">핏 비교(월)</th>
          </tr>
        </thead>
        <tbody>
          {TIERS.map((t) => {
            const on = t.id === current;
            const refLimit = t.topLimit === t.bottomLimit ? formatLimit(t.topLimit, "벌") : `${formatLimit(t.topLimit, "벌")}·${formatLimit(t.bottomLimit, "벌")}`;
            return (
              <tr key={t.id} className={`border-b border-neutral-100 ${on ? "bg-emerald-50" : ""}`}>
                <td className="py-3 pl-1 pr-2 align-top">
                  <span className="whitespace-nowrap text-sm font-semibold">{t.name}</span>
                  {on ? <span className="ml-1 whitespace-nowrap text-emerald-600">현재</span> : null}
                  {onChange && !on ? (
                    <button onClick={() => onChange(t.id)} className="mt-1 block rounded-full border border-neutral-300 bg-white px-2 py-0.5 text-[11px]">
                      이 등급으로 변경
                    </button>
                  ) : null}
                </td>
                <td className="py-3 text-right align-top">{formatPrice(t.monthlyPrice)}</td>
                <td className="py-3 text-right align-top">{refLimit}</td>
                <td className="py-3 pr-1 text-right align-top">{formatLimit(t.monthlyCompareLimit, "회")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
