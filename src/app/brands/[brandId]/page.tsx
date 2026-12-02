import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import BrandLikeButton from "@/components/BrandLikeButton";
import BrandLogo from "@/components/BrandLogo";
import ProductList from "./ProductList";
import { brands, getBrand, productsByBrand } from "@/lib/data";

export async function generateStaticParams() {
  return brands.map((b) => ({ brandId: b.id }));
}

export default async function BrandPage({ params }: PageProps<"/brands/[brandId]">) {
  const { brandId } = await params;
  const brand = getBrand(brandId);
  if (!brand) notFound();
  const items = productsByBrand(brandId);
  // 공식 스토어 링크(storeUrl)가 없으면 링크를 숨긴다
  const storeUrl = brand.storeUrl;
  return (
    <main className="flex-1">
      <Header title={brand.name} back="/" />
      <section className="flex items-center gap-4 border-b border-neutral-100 px-5 pb-5 pt-2">
        <BrandLogo brand={brand} size="detail" />
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-2xl font-bold leading-tight tracking-wide">{brand.nameEn}</h2>
          <p className="mt-1 text-sm text-neutral-500">{brand.name}</p>
        </div>
        <BrandLikeButton brandId={brand.id} className="h-10 w-10" />
      </section>
      <div className="flex items-center justify-between px-5 pt-4 text-xs text-neutral-500">
        <span>상품 {items.length}개</span>
        {storeUrl ? (
          <Link href={storeUrl} target="_blank" rel="noopener noreferrer" className="underline">
            공식 스토어
          </Link>
        ) : null}
      </div>
      {/* 탭(?tab=)은 주소 쿼리로 정한다. useSearchParams를 쓰므로 Suspense로 감싼다 */}
      <Suspense fallback={null}>
        <ProductList items={items} />
      </Suspense>
    </main>
  );
}
