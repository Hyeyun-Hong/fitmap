"use client";
// 상의/하의 탭 바(브랜드 전체 · 브랜드 상세 공용)
import type { Category } from "@/types/fitmap";
import { CATEGORY_LABEL } from "@/lib/data";

export const CATEGORY_TABS: Category[] = ["top", "bottom"];

export default function CategoryTabs({
  value,
  onChange,
  suffix = "",
}: {
  value: Category;
  onChange: (c: Category) => void;
  suffix?: string;
}) {
  return (
    <div role="tablist" className="grid grid-cols-2 border-b border-neutral-200">
      {CATEGORY_TABS.map((c) => (
        <button
          key={c}
          type="button"
          role="tab"
          aria-selected={value === c}
          onClick={() => onChange(c)}
          className={`py-3 text-sm ${value === c ? "border-b-2 border-neutral-900 font-bold" : "text-neutral-400"}`}
        >
          {CATEGORY_LABEL[c]}
          {suffix}
        </button>
      ))}
    </div>
  );
}
