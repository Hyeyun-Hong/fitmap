"use client";
// 마이페이지 '찜한 브랜드' 가로 목록. PREVIEW개까지만 보여주고, 나머지는 끝에서 더 밀거나 '전체 보기'로 본다.
import { productsByBrand } from "@/lib/data";
import type { Brand } from "@/types/fitmap";
import BrandCard from "@/components/BrandCard";
import PullToAllRow, { PREVIEW } from "./PullToAllRow";

export default function LikedBrandsRow({ brands }: { brands: Brand[] }) {
  return (
    <PullToAllRow allHref="/mypage/likes?tab=brand" hasMore={brands.length > PREVIEW}>
      {brands.slice(0, PREVIEW).map((b) => (
        <li key={b.id} className="w-36 shrink-0">
          <BrandCard brand={b} count={productsByBrand(b.id).length} className="h-full" />
        </li>
      ))}
    </PullToAllRow>
  );
}
