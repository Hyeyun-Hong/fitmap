"use client";
import Link from "next/link";
import { removeReference, setPrimary } from "@/lib/storage";
import { SUB_LABEL } from "@/lib/data";
import { PART_LABEL } from "@/types/fitmap";
import { partsOf } from "@/lib/fit";
import { useRefsReadOnly } from "@/lib/usePlan";
import type { ReferenceGarment } from "@/types/fitmap";

/**
 * 기준 옷 카드. 마이페이지 기준 옷 슬라이드와 기준 옷 전체 화면에서 같이 쓴다.
 * canSetPrimary: 대표가 아닌 옷에 "대표로" 버튼을 보여줄지(슬라이드·전체 화면)
 */
export default function ReferenceCard({ r, canSetPrimary = false }: { r: ReferenceGarment; canSetPrimary?: boolean }) {
  // 남은 핏 비교가 없거나(비기너 무료 소진, 핏 패스 소진·만료) 한도보다 많이 등록돼 있으면 조회만 가능(수정·삭제 숨김). 옷은 지우지 않는다
  const readOnly = useRefsReadOnly();
  return (
    <li className={`rounded-xl border p-4 ${r.isPrimary ? "border-neutral-900" : "border-neutral-200"}`}>
      <div className="flex items-start justify-between gap-2">
        {r.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-neutral-50 object-contain" />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-xs text-neutral-500">{[r.brandName, SUB_LABEL[r.subCategory], r.size].filter(Boolean).join(" · ")}</p>
          <p className="font-semibold">{r.name}</p>
        </div>
        {r.isPrimary ? (
          <span className="shrink-0 rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">대표</span>
        ) : canSetPrimary ? (
          <button onClick={() => setPrimary(r.id)} className="shrink-0 rounded-full border border-neutral-300 px-2 py-0.5 text-xs">
            대표로
          </button>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        {partsOf(r.category)
          .filter((p) => r.measurements[p] != null)
          .map((p) => `${PART_LABEL[r.category][p]} ${r.measurements[p]}`)
          .join(" · ")}
      </p>
      <div className="mt-3 flex gap-2">
        {readOnly ? (
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-500">읽기 전용 · 조회만 가능</span>
        ) : (
          <>
            <Link href={`/register?edit=${encodeURIComponent(r.id)}`} className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
              수정
            </Link>
            <button onClick={() => removeReference(r.id)} className="rounded-full px-3 py-1 text-xs text-neutral-400 underline">
              삭제
            </button>
          </>
        )}
      </div>
    </li>
  );
}
