"use client";
// 마이페이지 기준 옷 가로 슬라이드(상의·하의 각각).
// 대표 기준 옷을 맨 앞에 두고, 한 번에 카드 1장씩 스냅한다(다음 카드는 보이지 않게 폭 100%, 스크롤바 숨김).
// 1개면 슬라이드 없이 카드 하나만 보여준다.
import { useEffect, useRef } from "react";
import type { ReferenceGarment } from "@/types/fitmap";
import ReferenceCard from "./ReferenceCard";

export default function ReferenceSlider({ list }: { list: ReferenceGarment[] }) {
  const ref = useRef<HTMLUListElement>(null);
  // 대표가 맨 앞에 오도록 정렬(나머지는 등록 순서 유지)
  const sorted = [...list].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const primaryId = sorted[0]?.id;

  // 대표가 바뀌면 새 대표가 맨 앞으로 오므로 처음 위치로 되돌린다
  useEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [primaryId]);

  if (sorted.length <= 1) {
    return <ul>{sorted[0] ? <ReferenceCard r={sorted[0]} /> : null}</ul>;
  }

  return (
    <ul
      ref={ref}
      aria-label="기준 옷 목록, 옆으로 넘겨 보세요"
      className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-10 overflow-x-auto overscroll-x-contain px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>li]:w-full [&>li]:shrink-0 [&>li]:snap-start"
    >
      {sorted.map((r) => (
        <ReferenceCard key={r.id} r={r} canSetPrimary />
      ))}
    </ul>
  );
}
