"use client";
import type { GenderFilter } from "@/types/fitmap";
import { GENDER_FILTER_LABEL } from "@/lib/data";
import { setGenderFilter, useGenderFilter } from "@/lib/storage";

const ORDER: GenderFilter[] = ["all", "men", "women"];

/**
 * 목록 위 '전체 · 남성 · 여성' 고르기. 기본은 전체이고, 고른 값은 이 기기에 저장돼 다른 목록에도 그대로 쓰인다.
 * 거르기는 각 목록이 data.ts의 matchesGender()로 한다
 */
export default function GenderTabs({ className = "" }: { className?: string }) {
  const value = useGenderFilter();
  return (
    <div role="radiogroup" aria-label="성별" className={`flex items-center text-[14px] ${className}`}>
      {ORDER.map((g, i) => (
        <span key={g} className="flex items-center">
          {i > 0 ? <span className="mx-2.5 h-3 w-px bg-neutral-300" aria-hidden /> : null}
          <button
            type="button"
            role="radio"
            aria-checked={value === g}
            onClick={() => setGenderFilter(g)}
            className={`py-1 ${value === g ? "font-bold text-neutral-900 underline decoration-2 underline-offset-[6px]" : "text-neutral-400"}`}
          >
            {GENDER_FILTER_LABEL[g]}
          </button>
        </span>
      ))}
    </div>
  );
}
