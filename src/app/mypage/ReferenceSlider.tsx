"use client";
// 마이페이지 기준 옷 가로 슬라이드(상의·하의 각각).
// 대표 기준 옷을 맨 앞에 두고, 한 번에 카드 1장씩 스냅한다(다음 카드는 보이지 않게 폭 100%, 스크롤바 숨김).
// 카드 아래 점(●○○)으로 현재 위치를 보여주고, 점을 누르면 그 카드로 넘어간다.
// 1개면 슬라이드 없이 카드 하나만 보여준다.
import { useEffect, useRef, useState } from "react";
import type { ReferenceGarment } from "@/types/fitmap";
import ReferenceCard from "./ReferenceCard";

export default function ReferenceSlider({ list }: { list: ReferenceGarment[] }) {
  const ref = useRef<HTMLUListElement>(null);
  // 대표가 맨 앞에 오도록 정렬(나머지는 등록 순서 유지)
  const sorted = [...list].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const primaryId = sorted[0]?.id;
  const [index, setIndex] = useState(0);
  // 카드 폭(ul 폭 - 좌우 여백 40px) + 간격 40px = ul 폭이므로, 한 칸 = clientWidth
  const current = Math.min(index, sorted.length - 1);

  const onScroll = (e: React.UIEvent<HTMLUListElement>) => {
    const el = e.currentTarget;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };
  const goTo = (i: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  // 대표가 바뀌면 새 대표가 맨 앞으로 오므로 처음 위치로 되돌린다
  useEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [primaryId]);

  if (sorted.length <= 1) {
    return <ul>{sorted[0] ? <ReferenceCard r={sorted[0]} /> : null}</ul>;
  }

  return (
    <div>
      <ul
        ref={ref}
        onScroll={onScroll}
        aria-label="기준 옷 목록, 옆으로 넘겨 보세요"
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-10 overflow-x-auto overscroll-x-contain px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>li]:w-full [&>li]:shrink-0 [&>li]:snap-start"
      >
        {sorted.map((r) => (
          <ReferenceCard key={r.id} r={r} canSetPrimary />
        ))}
      </ul>
      <div className="mt-2 flex justify-center gap-1.5">
        {sorted.map((r, i) => (
          <button
            key={r.id}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`${i + 1}번째 기준 옷 보기`}
            aria-current={i === current ? "true" : undefined}
            className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-neutral-900" : "w-1.5 bg-neutral-300"}`}
          />
        ))}
      </div>
    </div>
  );
}
