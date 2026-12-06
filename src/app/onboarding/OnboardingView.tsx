"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addReference, getTier, markOnboardingSeen, primaryOf, useGenderFilter, useReferences } from "@/lib/storage";
import GenderTabs from "@/components/GenderTabs";
import { canAddRef } from "@/lib/grade";
import { continueAsGuest, getAccount, useAccount } from "@/lib/auth";
import { products, getBrand, getOverlayPhoto, getReview, hasMeasurements, matchesGender, matchesQuery, normalizeQuery, CATEGORY_LABEL } from "@/lib/data";
import { compareProduct } from "@/lib/fit";
import { bySimilarity, useScored } from "@/lib/useSimilarity";
import ProductImage from "@/components/ProductImage";
import FitOverlay from "@/components/FitOverlay";
import ReviewCard from "@/components/ReviewCard";
import type { Category, Measurements, Product, ReferenceGarment } from "@/types/fitmap";

/**
 * 온보딩: 소개 4장(넘기기: 같은 M 다른 핏 → 재는 법도 제각각 → 실제 모양으로 겹치기 → 숫자로 모르는 건 리뷰로) → 갖고 있는 옷을 상품 사진 목록에서 고르기 → 그 옷 기준으로 비슷한 상품 보기.
 * 흰 바탕 · 검정 글씨 · 사진 그리드 · 각진 검정 버튼(쇼핑 앱 목록 화면처럼).
 * 소개 화면의 숫자·트레이싱지·리뷰 요약은 모두 실제 상품 데이터로 계산한다(지어낸 값 없음).
 * '둘러보기만 할게요'는 기준 옷 없이 비회원으로 홈에 간다. 직접 재서 등록하는 건 회원 기능이다.
 */

// 소개 화면 예시 상품(데이터에 없으면 그 부분만 숨긴다)
const SAME_M = ["P198", "P189"] as const; // 같은 M, 가슴단면이 크게 다른 두 상품
const METHOD_PAIR = ["P198", "P199"] as const; // 같은 브랜드 롱슬리브: 일반 소매(어깨너비 있음) vs 래글런(어깨너비 없음)
const OVERLAY_REF = "P201"; // 트레이싱지 예시: 기준 옷(M)
const OVERLAY_CMP = "P200"; // 트레이싱지 예시: 비교 상품
const REVIEW_EXAMPLE = "P202"; // 리뷰 요약 예시

const find = (id: string) => products.find((p) => p.id === id) ?? null;
const brandEn = (p: Product) => getBrand(p.brandId)?.nameEn ?? p.brandName;

/** 상품의 한 사이즈를 기준 옷 모양으로(소개 화면 계산용, 저장하지 않음) */
function asReference(p: Product, size: string): ReferenceGarment | null {
  const s = p.sizes.find((x) => x.label === size);
  if (!s) return null;
  const m: Measurements = {};
  for (const [k, v] of Object.entries(s.measurements)) if (typeof v === "number") m[k as keyof Measurements] = v;
  return { id: `example-${p.id}`, name: p.name, brandName: p.brandName, category: p.category, subCategory: p.subCategory, size, measurements: m, measurementBasis: p.measurementBasis ?? {}, inputMethod: "from_product", sourceProductId: p.id, isPrimary: true, createdAt: "" };
}

/** 공통 헤더 위를 덮는 전체 화면(모바일 폭 가운데 정렬) */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="fixed inset-0 z-40 bg-white text-black">
      <div className="mx-auto flex h-full max-w-md flex-col">{children}</div>
    </main>
  );
}

function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between px-5">
      <span className="text-[17px] font-black tracking-tight">FIT MAP</span>
      {right}
    </div>
  );
}

const btn = "flex h-[52px] w-full items-center justify-center text-[15px] font-bold";
const BLACK = `${btn} bg-black text-white disabled:bg-neutral-200 disabled:text-neutral-400`;

// ---------- 소개 3장 ----------

function SlideSameM() {
  const [a, b] = SAME_M.map(find);
  const ca = a?.sizes.find((s) => s.label === "M")?.measurements.chest;
  const cb = b?.sizes.find((s) => s.label === "M")?.measurements.chest;
  const ok = a && b && typeof ca === "number" && typeof cb === "number";
  return (
    <>
      {ok ? (
        <div className="grid grid-cols-2 gap-2">
          {[
            [a, ca],
            [b, cb],
          ].map(([p, c]) => {
            const prod = p as Product;
            return (
              <div key={prod.id}>
                <div className="relative">
                  <ProductImage label={prod.brandName} src={prod.imageUrl} alt="" className="aspect-[3/4] w-full" />
                  <span className="absolute left-2 top-2 bg-black px-2 py-1 text-[11px] font-black text-white">M</span>
                  <span className="absolute bottom-2 left-2 bg-white px-2 py-1 text-[12px] font-bold">가슴단면 {c as number}cm</span>
                </div>
                <p className="mt-1.5 text-[11px] font-bold uppercase">{brandEn(prod)}</p>
                <p className="line-clamp-1 text-[12px] text-neutral-500">{prod.name}</p>
              </div>
            );
          })}
        </div>
      ) : null}
      <h1 className="mt-6 text-[28px] font-black leading-[1.25]">
        같은 M인데
        <br />
        {ok ? `가슴이 ${Math.round(Math.abs(cb - ca) * 10) / 10}cm 달라요.` : "핏은 달라요."}
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-neutral-500">브랜드마다 사이즈 기준이 달라요. 잘 맞았던 옷 한 벌로 다른 옷의 핏을 미리 비교해 드릴게요.</p>
    </>
  );
}

const PART_LABEL = { shoulder: "어깨", chest: "가슴", length: "총장", sleeve: "소매" } as const;
// 상의 그림(소매 재는 법 설명용)
const TOP_SHAPE = "M36 14 L50 8 Q60 16 70 8 L84 14 L112 80 L100 84 L82 38 L82 104 L38 104 L38 38 L20 84 L8 80 Z";

function SleeveHow({ from }: { from: "shoulder" | "neck" }) {
  return (
    <div className="flex flex-1 flex-col items-center border border-neutral-200 py-2">
      <svg width="80" height="72" viewBox="0 0 120 110" aria-hidden>
        <path d={TOP_SHAPE} fill="#f5f5f5" stroke="#a3a3a3" strokeWidth="1.5" strokeLinejoin="round" />
        {from === "shoulder" ? (
          <polyline points="84,14 106,82" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <polyline points="60,11 84,14 106,82" fill="none" stroke="#e11d48" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 4" />
        )}
        <circle cx={from === "shoulder" ? 84 : 60} cy={from === "shoulder" ? 14 : 11} r="4" fill={from === "shoulder" ? "#000" : "#e11d48"} />
      </svg>
      <p className="text-[12px] font-bold">{from === "shoulder" ? "소매길이" : "화장"}</p>
      <p className="text-[11px] text-neutral-500">{from === "shoulder" ? "어깨선부터" : "목 뒤 중심부터"}</p>
    </div>
  );
}

/** 상품마다 재는 부위·재는 법이 다르다는 것과, FIT MAP이 그걸 어떻게 다루는지 */
function SlideMethods() {
  const pair = METHOD_PAIR.map(find).filter((p): p is Product => p !== null);
  const measured = (p: Product) => (Object.keys(PART_LABEL) as (keyof typeof PART_LABEL)[]).map((k) => [k, p.sizes.some((sz) => typeof sz.measurements[k] === "number")] as const);
  return (
    <>
      {pair.length === 2 ? (
        <div className="space-y-2">
          {pair.map((p) => (
            <div key={p.id} className="flex gap-3 border-b border-neutral-200 pb-2">
              <ProductImage label={p.brandName} src={p.imageUrl} alt="" className="h-[76px] w-[57px] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase">{brandEn(p)}</p>
                <p className="truncate text-[12px] text-neutral-500">{p.name}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {measured(p).map(([k, has]) => (
                    <span key={k} className={`px-1.5 py-0.5 text-[11px] ${has ? "bg-black font-bold text-white" : "border border-dashed border-neutral-300 text-neutral-400 line-through"}`}>
                      {PART_LABEL[k]}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex gap-2">
        <SleeveHow from="shoulder" />
        <SleeveHow from="neck" />
      </div>
      <h1 className="mt-4 text-[28px] font-black leading-[1.25]">
        재는 법도
        <br />
        제각각이에요.
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-neutral-500">
        래글런은 어깨너비를 안 재고, 소매는 어깨선부터 재기도 목 뒤부터 재기도 해요. 기준이 다른 숫자는 억지로 맞추지 않고 &lsquo;비교 불가&rsquo;로 알려 드려요.
      </p>
    </>
  );
}

function SlideOverlay() {
  const refP = find(OVERLAY_REF);
  const p = find(OVERLAY_CMP);
  const ref = refP ? asReference(refP, "M") : null;
  const result = ref && p ? compareProduct(ref, p) : null;
  const best = result?.bySize.find((s) => s.sizeLabel === result.recommendedSize);
  return (
    <>
      {refP && p && ref && best ? (
        <>
          <div className="flex items-end justify-between border-b border-black pb-2">
            <div className="min-w-0">
              <p className="text-[11px] text-neutral-500">내 옷 {brandEn(refP)} M 기준</p>
              <p className="truncate text-[13px] font-bold">
                {brandEn(p)} · {best.sizeLabel} 사이즈
              </p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block text-[11px] text-neutral-500">핏 유사도</span>
              <span className="text-[26px] font-black leading-none">{best.similarity}%</span>
            </p>
          </div>
          {/* 트레이싱지 그림만 보이게 아래 조작 버튼은 잘라 낸다 */}
          <div className="pointer-events-none -mx-2 mt-1 h-[240px] overflow-hidden" aria-hidden>
            <FitOverlay
              category={p.category}
              subCategory={p.subCategory}
              diffs={best.diffs}
              sizeLabel={best.sizeLabel}
              photo={getOverlayPhoto(p.id)}
              refSub={ref.subCategory}
              refPhoto={getOverlayPhoto(refP.id)}
            />
          </div>
        </>
      ) : null}
      <h1 className="mt-3 text-[28px] font-black leading-[1.25]">
        실제 옷 모양으로
        <br />
        겹쳐 봐요.
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-neutral-500">
        상품 사진의 윤곽을 실측에 맞춰 트레이싱지처럼 겹쳐요. 숫자로 비교할 수 없는 부위도 모양으로 확인하고, 비교할 수 있는 부위는 cm 차이로 보여 드려요.
      </p>
    </>
  );
}

function SlideReview() {
  const p = find(REVIEW_EXAMPLE);
  const review = p ? getReview(p.id) : null;
  return (
    <>
      {p && review ? (
        <>
          <div className="flex gap-3 border-b border-neutral-200 pb-3">
            <ProductImage label={p.brandName} src={p.imageUrl} alt="" className="h-24 w-[72px] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase">{brandEn(p)}</p>
              <p className="line-clamp-2 text-[13px] text-neutral-600">{p.name}</p>
            </div>
          </div>
          <div className="mt-3 [&_section]:rounded-none [&_section]:border-black">
            <ReviewCard review={review} />
          </div>
        </>
      ) : null}
      <h1 className="mt-6 text-[28px] font-black leading-[1.25]">
        숫자로 모르는 건
        <br />
        리뷰로 채워요.
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-neutral-500">
        신축성, 두께, 크게 나왔는지는 실측표에 없어요. 실제 구매 리뷰를 AI가 정리하고, 작게·크게 느꼈다는 의견은 개수로 세서 보여 드려요.
      </p>
    </>
  );
}

const SLIDES = [SlideSameM, SlideMethods, SlideOverlay, SlideReview];

/** 소개 화면: 옆으로 넘기는 3장. 마지막 장에서 시작, 언제든 둘러보기·로그인 가능 */
function Intro({ member, onStart, onBrowse }: { member: boolean; onStart: () => void; onBrowse: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;
  const goTo = (i: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  return (
    <Shell>
      <div className="flex shrink-0 gap-1 px-5 pt-3" aria-hidden>
        {SLIDES.map((_, i) => (
          <span key={i} className={`h-[3px] flex-1 transition-colors ${i <= index ? "bg-black" : "bg-neutral-200"}`} />
        ))}
      </div>
      <TopBar
        right={
          last ? null : (
            <button onClick={() => goTo(SLIDES.length - 1)} className="py-2 text-[13px] text-neutral-400">
              건너뛰기
            </button>
          )
        }
      />
      <div
        ref={scroller}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((Slide, i) => (
          <section key={i} aria-label={`소개 ${i + 1} / ${SLIDES.length}`} className="w-full shrink-0 snap-center overflow-y-auto px-5 pt-1">
            <Slide />
          </section>
        ))}
      </div>
      <div className="shrink-0 space-y-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <button onClick={last ? onStart : () => goTo(index + 1)} className={BLACK}>
          {last ? "내 옷으로 시작하기" : "다음"}
        </button>
        <div className="flex items-center justify-center gap-3 pt-1 text-[13px] text-neutral-500">
          <button onClick={onBrowse} className="underline underline-offset-2">
            둘러보기만 할게요
          </button>
          {member ? null : (
            <>
              <span className="h-3 w-px bg-neutral-300" aria-hidden />
              <Link href="/login" onClick={() => markOnboardingSeen()}>
                이미 회원이에요? <b className="text-black underline underline-offset-2">로그인</b>
              </Link>
            </>
          )}
        </div>
      </div>
    </Shell>
  );
}

type Step = "intro" | "pick" | "done";

export default function OnboardingView() {
  const router = useRouter();
  const account = useAccount();
  const member = account?.mode === "member";
  const [step, setStep] = useState<Step>("intro");
  const [category, setCategory] = useState<Category>("top");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Product | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const refs = useReferences();

  // 로그인 · 비회원 선택 전이면 비회원으로 시작한다(로그인 화면의 '비회원으로 둘러보기'와 같다)
  const ensureGuest = async () => {
    if ((await getAccount()) === null) continueAsGuest();
  };
  const browse = async () => {
    markOnboardingSeen();
    await ensureGuest();
    router.replace("/");
  };
  // 목록에 없는 옷을 직접 재서 등록하기: 회원 기능이라 비회원이면 로그인 뒤 등록 화면으로
  const manualHref = member ? "/register" : "/login?next=/register";

  const gender = useGenderFilter();
  const list = useMemo(() => {
    const query = normalizeQuery(q);
    return products.filter((p) => p.category === category && matchesGender(p, gender) && hasMeasurements(p) && (!query || matchesQuery(p, query))).slice(0, 60);
  }, [category, q, gender]);

  const save = async () => {
    if (!picked || !size) return;
    const s = picked.sizes.find((x) => x.label === size);
    if (!s) return;
    if (!canAddRef(getTier(), refs ?? [], picked.category)) {
      return setError("현재 등급에서 등록할 수 있는 기준 옷을 모두 채웠어요. 마이페이지에서 관리해 주세요.");
    }
    const measurements: Measurements = {};
    for (const [k, v] of Object.entries(s.measurements)) if (typeof v === "number") measurements[k as keyof Measurements] = v;
    addReference({
      name: picked.name,
      brandName: picked.brandName,
      category: picked.category,
      subCategory: picked.subCategory,
      size: s.label,
      officialUrl: picked.officialUrl,
      measurements,
      measurementBasis: picked.measurementBasis ?? {},
      inputMethod: "from_product",
      sourceProductId: picked.id,
      photo: picked.imageUrl ?? undefined,
    });
    markOnboardingSeen();
    await ensureGuest();
    setSavedId(picked.id);
    setStep("done");
  };

  if (step === "intro") {
    return <Intro member={member} onStart={() => setStep("pick")} onBrowse={browse} />;
  }

  if (step === "pick") {
    return (
      <Shell>
        <TopBar
          right={
            <button onClick={browse} className="py-2 text-[13px] text-neutral-400">
              나중에 할게요
            </button>
          }
        />
        <div className="shrink-0 px-5">
          <h1 className="text-[22px] font-black leading-snug">
            가장 잘 맞았던 옷을
            <br />
            골라 주세요
          </h1>
          <label className="mt-3 flex h-10 items-center gap-2 border-b-2 border-black">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a3a3a3" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <span className="sr-only">상품 검색</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="브랜드, 상품명 검색" className="min-w-0 flex-1 text-[14px] outline-none placeholder:text-neutral-400" />
          </label>
          <GenderTabs className="mt-2" />
          <div className="mt-1 flex gap-5 border-b border-neutral-200 text-[14px]">
            {(["top", "bottom"] as Category[]).map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCategory(c);
                  setPicked(null);
                  setSize(null);
                  setError("");
                }}
                className={`-mb-px py-2.5 ${category === c ? "border-b-2 border-black font-bold" : "text-neutral-400"}`}
              >
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-3">
          <div className="grid grid-cols-3 gap-x-1.5 gap-y-3">
            {list.map((p) => {
              const on = picked?.id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setPicked(on ? null : p);
                    setSize(null);
                    setError("");
                  }}
                  aria-pressed={on}
                  className="text-left"
                >
                  <span className={`relative block ${on ? "outline outline-2 -outline-offset-2 outline-black" : ""}`}>
                    <ProductImage label={p.brandName} src={p.imageUrl} alt="" className="aspect-[3/4] w-full" />
                    {on ? <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black text-[11px] text-white">✓</span> : null}
                  </span>
                  <span className="mt-1 block truncate text-[10px] font-bold uppercase">{brandEn(p)}</span>
                  <span className="block truncate text-[11px] text-neutral-500">{p.name}</span>
                </button>
              );
            })}
          </div>
          {list.length === 0 ? <p className="py-10 text-center text-sm text-neutral-500">찾는 상품이 없어요.</p> : null}
          <div className="mt-6 border-t border-neutral-200 pt-4 text-center">
            <Link href={manualHref} onClick={() => markOnboardingSeen()} replace className="text-[13px] font-bold underline underline-offset-2">
              목록에 없어요, 직접 잴게요
            </Link>
            {member ? null : <p className="mt-1 text-[11px] text-neutral-400">직접 재서 등록하는 건 회원 기능이라 로그인 화면으로 가요.</p>}
          </div>
        </div>
        {picked ? (
          <div className="shrink-0 border-t border-black bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            <p className="line-clamp-1 text-[12px] text-neutral-500">
              <b className="uppercase text-black">{brandEn(picked)}</b> {picked.name}
            </p>
            <p className="mt-3 text-[13px] font-bold">가지고 있는 사이즈</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {picked.sizes.map((s) => (
                <button
                  key={s.label}
                  onClick={() => setSize(s.label)}
                  className={`min-w-11 border px-3 py-2 text-center text-[13px] ${size === s.label ? "border-black bg-black font-bold text-white" : "border-neutral-300"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {error ? <p className="mt-2 text-[13px] text-rose-600">{error}</p> : null}
            <button onClick={save} disabled={!size} className={`${BLACK} mt-4`}>
              {size ? "이 옷으로 할게요" : "사이즈를 골라 주세요"}
            </button>
          </div>
        ) : (
          <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <button disabled className={BLACK}>
              옷을 골라 주세요
            </button>
          </div>
        )}
      </Shell>
    );
  }

  return <Done productId={savedId} onFinish={() => router.replace("/")} />;
}

/** 마지막: 방금 등록한 기준 옷과, 그 옷 기준으로 유사도가 높은 상품 6개 */
function Done({ productId, onFinish }: { productId: string | null; onFinish: () => void }) {
  const refs = useReferences();
  const source = products.find((p) => p.id === productId) ?? null;
  const ref = source ? primaryOf(refs, source.category) : undefined;
  const gender = useGenderFilter();
  const candidates = useMemo(
    () => (source ? products.filter((p) => p.category === source.category && p.id !== source.id && matchesGender(p, gender) && hasMeasurements(p)) : []),
    [source, gender],
  );
  const { scored } = useScored(candidates);
  const top = useMemo(() => [...scored].filter((s) => s.similarity !== null).sort(bySimilarity).slice(0, 6), [scored]);

  return (
    <Shell>
      <TopBar />
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <p className="text-[13px] font-bold">✓ 기준 옷을 등록했어요</p>
        {ref ? (
          <div className="mt-2 flex gap-3 border border-black p-3">
            <ProductImage label="" src={ref.photo ?? null} alt="" className="h-16 w-12 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase">
                {source ? brandEn(source) : ref.brandName}
                {ref.size ? ` · ${ref.size}` : ""}
              </p>
              <p className="truncate text-[13px] text-neutral-600">{ref.name}</p>
              <p className="mt-1 text-[11px] text-neutral-400">
                이제 모든 {source ? CATEGORY_LABEL[source.category] : "상품"}에 이 옷과의 핏 유사도가 보여요.
              </p>
            </div>
          </div>
        ) : null}
        <h1 className="mt-5 text-[22px] font-black leading-snug">이 옷과 핏이 비슷한 상품</h1>
        <div className="mt-3 grid grid-cols-3 gap-x-1.5 gap-y-3">
          {top.map(({ product: p, similarity }) => (
            <Link key={p.id} href={`/products/${p.id}`}>
              <span className="relative block">
                <ProductImage label={p.brandName} src={p.imageUrl} alt={`${p.brandName} ${p.name}`} className="aspect-[3/4] w-full" />
                <span className="absolute bottom-1.5 left-1.5 bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">유사도 {similarity}%</span>
              </span>
              <span className="mt-1 block truncate text-[10px] font-bold uppercase">{brandEn(p)}</span>
              <span className="block truncate text-[11px] text-neutral-500">{p.name}</span>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-neutral-400">상품을 누르면 트레이싱지로 겹쳐 볼 수 있어요. 실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요.</p>
      </div>
      <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <button onClick={onFinish} className={BLACK}>
          FIT MAP 시작하기
        </button>
      </div>
    </Shell>
  );
}
