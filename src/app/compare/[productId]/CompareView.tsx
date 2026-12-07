"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { Product, ReviewSummary } from "@/types/fitmap";
import { primaryOf, useReferences } from "@/lib/storage";
import { useShownReview } from "@/lib/reviewOverrides";
import { compareProduct } from "@/lib/fit";
import { CATEGORY_LABEL, getOverlayPhoto } from "@/lib/data";
import RefPicker from "@/components/RefPicker";
import DiffList from "@/components/DiffList";
import FitOverlay from "@/components/FitOverlay";
import FitVerdict from "@/components/FitVerdict";
import CloseSizesNote from "@/components/CloseSizesNote";
import { simLabel } from "@/components/SimilarityBadge";
import OpinionCard from "@/components/OpinionCard";
import CompareGate from "@/components/CompareGate";

export default function CompareView({ product, review: published }: { product: Product; review: ReviewSummary | null }) {
  // 리뷰 요약은 상품 상세에서 보여주고, 여기서는 AI 비교 분석의 재료로만 쓴다
  const { review } = useShownReview(product.id, published);
  const refs = useReferences();
  const sameCat = useMemo(() => (refs ?? []).filter((r) => r.category === product.category), [refs, product.category]);
  const [picked, setPicked] = useState("");
  const [size, setSize] = useState("");
  const reference = sameCat.find((r) => r.id === picked) ?? primaryOf(refs, product.category);
  const result = useMemo(() => (reference ? compareProduct(reference, product) : null), [reference, product]);
  const shownLabel = size && result?.bySize.some((s) => s.sizeLabel === size) ? size : result?.recommendedSize;
  const shown = result?.bySize.find((s) => s.sizeLabel === shownLabel);
  const best = result?.bySize.find((s) => s.sizeLabel === result.recommendedSize);

  if (refs === null) return null;

  return (
    <div className="space-y-5 px-5 py-5">
      <RefPicker refs={sameCat} value={reference?.id ?? ""} onChange={setPicked} categoryLabel={CATEGORY_LABEL[product.category]} />

      {reference && result ? (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-neutral-50 p-3">
              {reference.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={reference.photo} alt="" className="mb-2 h-16 w-16 rounded-md bg-white object-contain" />
              ) : null}
              <p className="text-xs text-neutral-400">내 기준 옷</p>
              <p className="mt-1 line-clamp-2 font-semibold">{reference.name}</p>
              <p className="text-xs text-neutral-500">{reference.size ?? ""}</p>
            </div>
            <div className="rounded-xl bg-neutral-50 p-3">
              <p className="text-xs text-neutral-400">비교 상품</p>
              <p className="mt-1 line-clamp-2 font-semibold">{product.name}</p>
              <p className="text-xs text-neutral-500">{product.brandName}</p>
            </div>
          </div>

          {reference.inputMethod === "manual" ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
              직접 측정은 오차가 클 수 있어요. 측정 가이드를 확인해 주세요.{" "}
              <Link href="/settings/guide" className="font-semibold underline">
                측정 가이드 보기
              </Link>
            </p>
          ) : null}

          {/* 주소로 바로 들어와도 "핏 비교하기"를 눌러야 열린다. 사이즈 바꿔 보기는 차감하지 않는다 */}
          <CompareGate productId={product.id} refId={reference.id} similarity={best?.similarity ?? null}>
          {result.bySize.length > 0 ? (
            <section>
              <p className="mb-2 text-xs text-neutral-500">사이즈를 눌러 비교해 보세요</p>
              <div className="flex flex-wrap gap-2">
                {result.bySize.map((s) => (
                  <button
                    key={s.sizeLabel}
                    onClick={() => setSize(s.sizeLabel)}
                    className={`rounded-full border px-3 py-1.5 text-sm ${s.sizeLabel === shownLabel ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"}`}
                  >
                    {s.sizeLabel}
                    {s.similarity !== null ? <span className="ml-1 text-xs opacity-70">{simLabel(s.similarity)}</span> : null}
                    {s.sizeLabel === result.recommendedSize ? <span className="ml-1 text-xs text-emerald-500">추천</span> : null}
                  </button>
                ))}
              </div>
              <CloseSizesNote result={result} className="mt-3" />
            </section>
          ) : null}

          {shown ? (
            <section className="space-y-4 rounded-xl bg-neutral-50 p-4">
              <FitVerdict size={shown} recommended={shown.sizeLabel === result.recommendedSize} />
              <FitOverlay
                category={product.category}
                subCategory={product.subCategory}
                diffs={shown.diffs}
                sizeLabel={shown.sizeLabel}
                lengthBasis={product.measurementBasis?.length}
                refLengthBasis={reference?.measurementBasis?.length}
                photo={getOverlayPhoto(product.id)}
                refSub={reference?.subCategory}
                refPhoto={reference?.sourceProductId ? getOverlayPhoto(reference.sourceProductId) : null}
                showZooms
              />
              <div className="rounded-xl bg-white p-3">
                <p className="mb-3 text-sm font-semibold">부위별 차이</p>
                <DiffList diffs={shown.diffs} />
              </div>
            </section>
          ) : null}

          {result.warnings.map((w) => (
            <p key={w} className="text-xs text-amber-700">
              {w}
            </p>
          ))}

          {result.recommendedSize ? (
            <section className="space-y-3">
              <h3 className="text-sm font-bold">AI 비교 분석</h3>
              <OpinionCard reference={reference} product={product} result={result} review={review} />
            </section>
          ) : null}
          </CompareGate>

          <p className="text-[11px] leading-relaxed text-neutral-400">
            핏 유사도는 기준 옷과 실측이 얼마나 비슷한지를 나타낸 값이에요. 실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요.
          </p>
        </>
      ) : null}

      <div className="sticky bottom-0 z-20 -mx-5 border-t border-neutral-100 bg-white/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <a href={product.officialUrl} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-neutral-900 py-3.5 text-center font-bold text-white">
          공식 페이지에서 보기
        </a>
      </div>
    </div>
  );
}
