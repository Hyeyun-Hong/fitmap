"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Product, ReviewSummary } from "@/types/fitmap";
import { PART_LABEL, DEFAULT_BASIS } from "@/types/fitmap";
import { primaryOf, useCompareUsage, useReferences } from "@/lib/storage";
import { useShownReview } from "@/lib/reviewOverrides";
import { compareKey, isCompared } from "@/lib/grade";
import { compareProduct, partsOf } from "@/lib/fit";
import { CATEGORY_LABEL, SUB_LABEL, won, getOverlayPhoto } from "@/lib/data";
import ProductImage from "@/components/ProductImage";
import RefPicker from "@/components/RefPicker";
import DiffList from "@/components/DiffList";
import FitOverlay from "@/components/FitOverlay";
import FitVerdict from "@/components/FitVerdict";
import CloseSizesNote from "@/components/CloseSizesNote";
import LikeButton from "@/components/LikeButton";
import RecentTracker from "@/components/RecentTracker";
import ReviewCard from "@/components/ReviewCard";
import ReviewWriteSheet from "@/components/ReviewWriteSheet";
import CompareGate from "@/components/CompareGate";

const BASIS_TEXT: Record<string, string> = { circumference: "둘레", inseam: "인심", center_back: "화장" };

export default function ProductDetail({ product, review: published }: { product: Product; review: ReviewSummary | null }) {
  // 편집자가 이 기기에 적용한 요약이 있으면 그것을 먼저 보여주고, 회원 리뷰 사이즈 느낌 개수를 더한다
  const { review, memberCount } = useShownReview(product.id, published);
  const [writing, setWriting] = useState(false);
  const refs = useReferences();
  const sameCat = useMemo(() => (refs ?? []).filter((r) => r.category === product.category), [refs, product.category]);
  const [picked, setPicked] = useState("");
  const reference = sameCat.find((r) => r.id === picked) ?? primaryOf(refs, product.category);

  const result = useMemo(() => (reference ? compareProduct(reference, product) : null), [reference, product]);
  const best = result?.bySize.find((s) => s.sizeLabel === result.recommendedSize);
  const parts = partsOf(product.category);
  // "핏 비교하기"를 눌러 이번 달 비교 횟수를 쓴 상품(같은 기준 옷)만 추천 사이즈·차이를 열고, AI 비교 분석은 비교 결과 자세히에서 보여준다
  const usage = useCompareUsage();
  const unlocked = usage !== null && isCompared(usage, compareKey(product.id, reference?.id));

  return (
    <div className="space-y-5 px-5 py-5">
      <RecentTracker productId={product.id} />
      <div className="relative">
        <ProductImage
          label="상품 이미지는 공식 페이지에서 확인해 주세요"
          src={product.imageUrl}
          alt={`${product.brandName} ${product.name}`}
          className="aspect-square w-full"
        />
        <LikeButton productId={product.id} className="absolute bottom-3 right-3" />
      </div>

      <section>
        <p className="text-xs text-neutral-500">
          {product.brandName} · {CATEGORY_LABEL[product.category]} · {SUB_LABEL[product.subCategory]}
        </p>
        <h2 className="mt-1 text-lg font-bold leading-snug">{product.name}</h2>
        <p className="mt-1">
          {product.price.sale !== null && product.price.regular !== null && product.price.sale < product.price.regular ? (
            <>
              <span className="mr-2 text-sm text-neutral-400 line-through">{won(product.price.regular)}</span>
              <span className="font-bold">{won(product.price.sale)}</span>
            </>
          ) : (
            <span className="font-bold">{won(product.price.sale ?? product.price.regular)}</span>
          )}
        </p>
        {product.material ? <p className="mt-1 text-xs text-neutral-500">소재 {product.material}</p> : null}
      </section>

      <section className="space-y-4 rounded-xl bg-neutral-50 p-4">
        <h3 className="text-sm font-bold">핏 비교</h3>
        {refs === null ? null : (
          <RefPicker refs={sameCat} value={reference?.id ?? ""} onChange={setPicked} categoryLabel={CATEGORY_LABEL[product.category]} />
        )}
        {result && product.sizes.length > 0 ? (
          <>
            <CompareGate productId={product.id} refId={reference?.id} similarity={best?.similarity ?? null}>
            {best && best.similarity !== null ? <FitVerdict size={best} recommended /> : null}
            {result ? <CloseSizesNote result={result} /> : null}
            {best ? (
              <FitOverlay
                category={product.category}
                subCategory={product.subCategory}
                diffs={best.diffs}
                sizeLabel={best.sizeLabel}
                lengthBasis={product.measurementBasis?.length}
                refLengthBasis={reference?.measurementBasis?.length}
                photo={getOverlayPhoto(product.id)}
                refSub={reference?.subCategory}
                refPhoto={reference?.sourceProductId ? getOverlayPhoto(reference.sourceProductId) : null}
              />
            ) : null}
            {/* 트레이싱지 바로 아래에 부위별 차이. '차이 나는 곳 크게 보기'는 비교 결과 자세히 화면에 있다 */}
            {best ? (
              <div className="rounded-xl bg-white p-3">
                <p className="mb-3 text-sm font-semibold">부위별 자세히 보기</p>
                <DiffList diffs={best.diffs} />
              </div>
            ) : null}
            </CompareGate>
            {result.warnings.map((w) => (
              <p key={w} className="text-xs text-amber-700">
                {w}
              </p>
            ))}
            <p className="text-[11px] text-neutral-400">실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요.</p>
          </>
        ) : null}
        {product.sizes.length === 0 ? <p className="text-sm text-neutral-500">공식 페이지에서 실측 정보를 확인하지 못한 상품이에요.</p> : null}
      </section>

      <ReviewCard review={review} memberCount={memberCount} />

      {product.sizes.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-bold">사이즈별 실측 (cm)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 text-left font-normal">사이즈</th>
                  {parts.map((p) => {
                    const b = product.measurementBasis?.[p] ?? DEFAULT_BASIS[p];
                    return (
                      <th key={p} className="py-2 font-normal">
                        {PART_LABEL[product.category][p]}
                        {BASIS_TEXT[b] ? <span className="block text-[10px] text-amber-600">({BASIS_TEXT[b]})</span> : null}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {product.sizes.map((s) => (
                  <tr key={s.label} className={`border-b border-neutral-100 ${unlocked && s.label === result?.recommendedSize ? "bg-emerald-50 font-bold" : ""}`}>
                    <td className="py-2 text-left">{s.label}</td>
                    {parts.map((p) => (
                      <td key={p} className="py-2">
                        {s.measurements[p] ?? "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
            출처: 공식 상품 페이지
            {product.source.checkedAt ? ` · 확인일 ${product.source.checkedAt}` : ""}
            {product.source.note ? ` · ${product.source.note}` : ""}
          </p>
        </section>
      ) : null}

      {/* 스크롤해도 화면 아래에 붙어 있는 버튼: 리뷰 쓰기 · 비교 결과 자세히(비교한 상품만) · 공식 페이지 */}
      <div className="sticky bottom-0 z-20 -mx-5 flex gap-2 border-t border-neutral-100 bg-white/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button onClick={() => setWriting(true)} className="shrink-0 rounded-xl border border-neutral-300 px-3.5 py-3 text-sm font-semibold">
          리뷰 쓰기
        </button>
        {unlocked ? (
          <Link href={`/compare/${product.id}`} className="flex-1 whitespace-nowrap rounded-xl border border-neutral-900 py-3 text-center text-sm font-bold">
            비교 결과 자세히
          </Link>
        ) : null}
        <a href={product.officialUrl} target="_blank" rel="noopener noreferrer" className="flex-1 whitespace-nowrap rounded-xl bg-neutral-900 py-3 text-center text-sm font-bold text-white">
          {unlocked ? "공식 페이지" : "공식 페이지에서 보기"}
        </a>
      </div>
      <ReviewWriteSheet product={product} open={writing} onClose={() => setWriting(false)} />
    </div>
  );
}
