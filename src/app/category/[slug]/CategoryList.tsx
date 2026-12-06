"use client";
import { useMemo, useState } from "react";
import type { ListSort, Product } from "@/types/fitmap";
import { matchesGender } from "@/lib/data";
import { useGenderFilter } from "@/lib/storage";
import GenderTabs from "@/components/GenderTabs";
import { sortScored, useScored } from "@/lib/useSimilarity";
import ProductCard from "@/components/ProductCard";
import SortTabs from "@/components/SortTabs";

export default function CategoryList({ items: all }: { items: Product[] }) {
  const gender = useGenderFilter();
  const items = useMemo(() => all.filter((p) => matchesGender(p, gender)), [all, gender]);
  const { scored } = useScored(items);
  const [sort, setSort] = useState<ListSort>("default");
  return (
    <>
      <div className="px-5 pt-3">
        <GenderTabs className="mb-3" />
        <p className="text-xs text-neutral-500">상품 {items.length}개 · 기본순은 핏 유사도 높은 순이에요</p>
        <div className="mt-2">
          <SortTabs value={sort} onChange={setSort} />
        </div>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-16 text-center text-sm text-neutral-400">이 조건의 상품은 아직 없어요. &lsquo;전체&rsquo;로 보면 다른 상품이 있어요.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 p-5">
          {sortScored(scored, sort).map((it) => (
            <li key={it.product.id}>
              <ProductCard item={it} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
