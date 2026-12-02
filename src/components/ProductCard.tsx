import Link from "next/link";
import type { Scored } from "@/lib/useSimilarity";
import { displayPrice, getBrand, won } from "@/lib/data";
import ProductImage from "./ProductImage";
import SimilarityBadge from "./SimilarityBadge";
import LikeButton from "./LikeButton";

export default function ProductCard({ item, className = "" }: { item: Scored; className?: string }) {
  const { product: p, similarity } = item;
  const price = displayPrice(p);
  return (
    <Link href={`/products/${p.id}`} className={`block ${className}`}>
      <div className="relative">
        <ProductImage label={p.brandName} src={p.imageUrl} alt={`${p.brandName} ${p.name}`} className="aspect-[3/4] w-full" />
        <LikeButton productId={p.id} className="absolute bottom-2 right-2 h-8 w-8" />
      </div>
      <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-neutral-700">{getBrand(p.brandId)?.nameEn ?? p.brandName}</p>
      <p className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</p>
      {price === null ? (
        <p className="mt-1 text-xs text-neutral-400">가격 정보 없음</p>
      ) : (
        <p className="mt-1 text-sm">{won(price)}</p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {p.sizes.length === 0 ? <span className="text-xs text-neutral-400">실측 없음</span> : <SimilarityBadge value={similarity} />}
      </div>
    </Link>
  );
}
