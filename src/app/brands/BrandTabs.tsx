"use client";
import { useState } from "react";
import type { Brand, Category } from "@/types/fitmap";
import { CATEGORY_LABEL } from "@/lib/data";
import BrandCard from "@/components/BrandCard";

type Row = Brand & { topCount: number; bottomCount: number };

export default function BrandTabs({ brands }: { brands: Row[] }) {
  const [tab, setTab] = useState<Category>("top");
  const shown = brands.filter((b) => (tab === "top" ? b.topCount : b.bottomCount) > 0);
  return (
    <div>
      <div className="grid grid-cols-2 border-b border-neutral-200">
        {(["top", "bottom"] as Category[]).map((c) => (
          <button key={c} onClick={() => setTab(c)} className={`py-3 text-sm ${tab === c ? "border-b-2 border-neutral-900 font-bold" : "text-neutral-400"}`}>
            {CATEGORY_LABEL[c]} 브랜드
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-3 p-5">
        {shown.map((b) => (
          <li key={b.id}>
            <BrandCard brand={b} count={tab === "top" ? b.topCount : b.bottomCount} className="h-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
