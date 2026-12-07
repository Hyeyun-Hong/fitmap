"use client";
import { useState } from "react";
import type { Brand, Category } from "@/types/fitmap";
import BrandCard from "@/components/BrandCard";
import CategoryTabs from "@/components/CategoryTabs";

type Row = Brand & { topCount: number; bottomCount: number };

export default function BrandTabs({ brands }: { brands: Row[] }) {
  const [tab, setTab] = useState<Category>("top");
  const shown = brands.filter((b) => (tab === "top" ? b.topCount : b.bottomCount) > 0);
  return (
    <div>
      <CategoryTabs value={tab} onChange={setTab} suffix=" 브랜드" />
      <ul className="grid grid-cols-2 gap-3 p-5">
        {shown.map((b) => (
          <li key={b.id}>
            <BrandCard brand={b} tab={tab} className="h-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
