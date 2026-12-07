"use client";
import Link from "next/link";
import Header from "@/components/Header";
import LikedBrandsRow from "./LikedBrandsRow";
import LikedProductsRow from "./LikedProductsRow";
import ReferenceSlider from "./ReferenceSlider";
import { useBrandLikes, useCompareUsage, useLikes, useMinSimilarity, useRecent, useReferences, useTier } from "@/lib/storage";
import { useAccount } from "@/lib/auth";
import { countRefs, formatPrice, formatUsage, tierFor, GUEST_MONTHLY_COMPARE_LIMIT } from "@/lib/grade";
import { CATEGORY_LABEL, getBrand, getProduct } from "@/lib/data";
import type { Brand, Category, Product } from "@/types/fitmap";

export default function MyPage() {
  const refs = useReferences();
  const savedTier = useTier();
  const auth = useAccount();
  // 비회원은 등급과 상관없이 월 핏 비교 5회
  const guest = auth !== undefined && auth?.mode !== "member";
  const tier = savedTier && tierFor(savedTier, !guest);
  const usage = useCompareUsage();
  const likes = useLikes();
  const brandLikes = useBrandLikes();
  // 데이터에서 빠진 상품·브랜드 ID는 보여줄 수 없으므로 뺀다
  const likedProducts = (likes ?? []).map(getProduct).filter((p): p is Product => Boolean(p));
  const likedBrands = (brandLikes ?? []).map(getBrand).filter((b): b is Brand => Boolean(b));
  const recent = useRecent();
  const minSimilarity = useMinSimilarity();
  const menu = [
    { label: "최근 본 상품", href: "/mypage/recent", note: recent ? String(recent.length) : "" },
    { label: "홈 추천 기준", href: "/mypage/recommend", note: minSimilarity === null ? "" : `${minSimilarity}% 이상` },
    { label: "설정", href: "/settings", note: "" },
  ];

  return (
    <main className="flex-1">
      <Header title="마이페이지" />
      <div className="space-y-8 px-5 pb-6 pt-2">
        {auth === undefined ? null : auth?.mode === "member" ? (
          <p className="text-lg font-bold">{auth.name}님, 반가워요</p>
        ) : (
          <Link href="/login" className="flex items-center justify-between rounded-xl bg-neutral-50 px-4 py-3 text-sm">
            <span>로그인하고 내 기준 옷을 관리해 보세요</span>
            <span className="font-semibold">로그인 ›</span>
          </Link>
        )}
        <section>
          <div className="rounded-2xl bg-neutral-900 p-5 text-white">
            <p className="text-xs text-neutral-400">내 등급</p>
            {tier === null || refs === null || usage === null ? (
              <div className="h-[156px]" />
            ) : (
              <>
                <div className="mt-1 flex items-end justify-between">
                  <p className="text-2xl font-bold">{tier.name}</p>
                  <p className="text-sm text-neutral-300">월 {formatPrice(tier.monthlyPrice)}</p>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: "상의", value: formatUsage(countRefs(refs, "top"), tier.topLimit, "벌") },
                    { label: "하의", value: formatUsage(countRefs(refs, "bottom"), tier.bottomLimit, "벌") },
                    { label: "이번 달 핏 비교", value: tier.monthlyCompareLimit === null ? "무제한" : formatUsage(usage.productIds.length, tier.monthlyCompareLimit, "회") },
                  ].map((it) => (
                    <div key={it.label} className="rounded-xl bg-neutral-800 px-1 py-2">
                      <dt className="text-[11px] text-neutral-400">{it.label}</dt>
                      <dd className="mt-0.5 text-sm font-bold">{it.value}</dd>
                    </div>
                  ))}
                </dl>
                {guest ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-neutral-400">
                    비회원은 핏 비교가 한 달 {GUEST_MONTHLY_COMPARE_LIMIT}회예요. 로그인하면 등급 한도({savedTier?.monthlyCompareLimit === null ? "무제한" : `${savedTier?.monthlyCompareLimit}회`})까지 쓸 수 있어요.
                  </p>
                ) : null}
                <Link href="/mypage/grade" className="mt-4 inline-block rounded-full border border-neutral-600 px-3 py-1.5 text-xs text-neutral-200">
                  등급 기준 조회 및 변경 ›
                </Link>
              </>
            )}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">
              내 기준 옷 <span className="text-emerald-600">{refs?.length ?? 0}</span>
            </h2>
            <Link href="/register" className="rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-bold text-white">
              + 등록
            </Link>
          </div>
          {refs !== null && refs.length === 0 ? (
            <Link href="/register" className="block rounded-xl border border-dashed border-neutral-300 py-8 text-center text-sm text-neutral-500">
              핏이 마음에 들었던 옷을 등록해 주세요
            </Link>
          ) : null}
          <div className="space-y-5">
            {(["top", "bottom"] as Category[]).map((c) => {
              const list = (refs ?? []).filter((r) => r.category === c);
              if (list.length === 0) return null;
              return (
                <div key={c}>
                  <p className="mb-2 text-xs font-semibold text-neutral-400">
                    {CATEGORY_LABEL[c]}
                    {list.length > 1 ? <span className="ml-1 font-normal">{list.length}벌 · 옆으로 넘겨 보세요</span> : null}
                  </p>
                  <ReferenceSlider list={list} />
                </div>
              );
            })}
          </div>
          {refs !== null && refs.length > 0 ? (
            <Link href="/mypage/references" className="mt-3 flex items-center justify-center gap-1 rounded-xl border border-neutral-200 py-3 text-sm text-neutral-600">
              더보기 <span className="text-xs text-neutral-400">(전체 {refs.length}벌 · 대표 변경)</span> ›
            </Link>
          ) : null}
        </section>

        {auth === undefined ? null : guest ? (
          <section>
            <h2 className="mb-3 text-lg font-bold">찜</h2>
            <div className="rounded-xl bg-neutral-50 px-4 py-5 text-center">
              <p className="text-sm text-neutral-600">찜은 회원만 쓸 수 있어요. 로그인하면 마음에 드는 상품과 브랜드를 모아 볼 수 있어요.</p>
              <Link href="/login?next=%2Fmypage" className="mt-3 inline-block rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">
                로그인하기
              </Link>
            </div>
          </section>
        ) : (
          <>
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  찜한 상품 <span className="text-emerald-600">{likedProducts.length}</span>
                </h2>
                {likedProducts.length > 0 ? (
                  <Link href="/mypage/likes" className="text-xs text-neutral-500">
                    전체 보기 ›
                  </Link>
                ) : null}
              </div>
              {likes === null ? null : likedProducts.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-neutral-500">찜한 상품이 없어요. 상품의 하트를 눌러 담아 보세요.</p>
                  <Link href="/" className="mt-4 inline-block rounded-lg border border-neutral-300 px-4 py-2 text-sm">
                    상품 보러 가기
                  </Link>
                </div>
              ) : (
                <LikedProductsRow products={likedProducts} />
              )}
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  찜한 브랜드 <span className="text-emerald-600">{likedBrands.length}</span>
                </h2>
                {likedBrands.length > 0 ? (
                  <Link href="/mypage/likes?tab=brand" className="text-xs text-neutral-500">
                    전체 보기 ›
                  </Link>
                ) : null}
              </div>
              {brandLikes === null ? null : likedBrands.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-neutral-500">찜한 브랜드가 없어요. 브랜드 페이지의 하트를 눌러 담아 보세요.</p>
                  <Link href="/brands" className="mt-4 inline-block rounded-lg border border-neutral-300 px-4 py-2 text-sm">
                    브랜드 보러 가기
                  </Link>
                </div>
              ) : (
                <LikedBrandsRow brands={likedBrands} />
              )}
            </section>
          </>
        )}

        <ul className="divide-y divide-neutral-100 border-y border-neutral-100">
          {menu.map((it) => (
            <li key={it.href}>
              <Link href={it.href} className="flex items-center justify-between py-4 text-[15px]">
                <span>{it.label}</span>
                <span className="flex items-center gap-2 text-sm text-neutral-400">
                  {it.note ? <span className="font-semibold text-neutral-900">{it.note}</span> : null}›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
