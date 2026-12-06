"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Category, ListSort, Product } from "@/types/fitmap";
import { sortScored, useScored } from "@/lib/useSimilarity";
import ProductCard from "@/components/ProductCard";
import SortTabs from "@/components/SortTabs";
import CategoryTabs from "@/components/CategoryTabs";
import GenderTabs from "@/components/GenderTabs";
import { matchesGender } from "@/lib/data";
import { useGenderFilter } from "@/lib/storage";

/** ?tab=top | ?tab=bottom. 없거나 잘못된 값이면 상의 */
const toTab = (v: string | null): Category => (v === "bottom" ? "bottom" : "top");

export default function ProductList({ items: all }: { items: Product[] }) {
  const gender = useGenderFilter();
  const items = useMemo(() => all.filter((p) => matchesGender(p, gender)), [all, gender]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = toTab(searchParams.get("tab"));
  const { scored } = useScored(items);
  const [sort, setSort] = useState<ListSort>("default");
  const shown = sortScored(scored, sort).filter((it) => it.product.category === tab);

  const changeTab = (c: Category) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", c);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <>
      <div className="pt-3">
        <CategoryTabs value={tab} onChange={changeTab} />
      </div>
      <div className="px-5 pt-3">
        <GenderTabs className="mb-1" />
        <p className="mb-2 text-xs text-neutral-500">상품 {items.length}개</p>
        <SortTabs value={sort} onChange={setSort} />
      </div>
      {shown.length === 0 ? (
        <p className="px-5 py-16 text-center text-sm text-neutral-400">{gender === "all" ? "등록된 상품이 없어요" : "이 조건의 상품은 아직 없어요"}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 p-5">
          {shown.map((it) => (
            <li key={it.product.id}>
              <ProductCard item={it} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
