// 브랜드 카드(브랜드 전체 · 찜한 브랜드 공용). 로고 → 영문명 → 한글명 → 상품 개수, 우측 상단 찜 하트.
import Link from "next/link";
import type { Brand } from "@/types/fitmap";
import BrandLogo from "./BrandLogo";
import BrandLikeButton from "./BrandLikeButton";

export default function BrandCard({ brand, count, className = "" }: { brand: Brand; count: number; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Link
        href={`/brands/${brand.id}`}
        className="flex h-full flex-col items-center rounded-xl border border-neutral-200 px-3 pb-4 pt-5 text-center"
      >
        <BrandLogo brand={brand} />
        <span className="mt-3 break-words text-[15px] font-bold leading-tight tracking-wide">{brand.nameEn}</span>
        <span className="mt-1 text-xs text-neutral-500">{brand.name}</span>
        <span className="mt-auto pt-2 text-[11px] text-neutral-400">상품 {count}개</span>
      </Link>
      <BrandLikeButton brandId={brand.id} className="absolute right-1.5 top-1.5 h-8 w-8" />
    </div>
  );
}
