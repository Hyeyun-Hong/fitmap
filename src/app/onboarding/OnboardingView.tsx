"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addReference, getTier, markOnboardingSeen, primaryOf, useReferences } from "@/lib/storage";
import { canAddRef } from "@/lib/grade";
import { continueAsGuest, getAccount, useAccount } from "@/lib/auth";
import { products, hasMeasurements, matchesQuery, normalizeQuery, CATEGORY_LABEL, SUB_LABEL } from "@/lib/data";
import { bySimilarity, useScored } from "@/lib/useSimilarity";
import ProductImage from "@/components/ProductImage";
import ProductCard from "@/components/ProductCard";
import type { Category, Measurements, Product } from "@/types/fitmap";

/**
 * 온보딩(H안): 소개 3장(넘기기) → 기준 옷 고르기 → 그 옷 기준으로 비슷한 상품 보여 주기.
 * '둘러보기만 할게요'는 기준 옷 없이 비회원으로 홈에 간다.
 * 온보딩을 마치면 첫 기준 옷이 등록돼 있다. 로그인은 강요하지 않고 비회원으로 시작한다(로그인은 마이페이지·설정에서).
 * 비회원은 FIT MAP 상품만 기준 옷으로 고를 수 있고, 직접 재서 등록하는 건 회원 기능이다.
 */

const TEE = "M70 40 L95 30 Q110 44 125 30 L150 40 L184 70 L166 92 L150 82 L150 186 L70 186 L70 82 L54 92 L36 70 Z";
const PANTS = "M74 26 L146 26 L156 194 L120 194 L110 84 L100 194 L64 194 Z";

/** 소개 그림 위 말풍선 */
const Chip = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className={`absolute rounded-full px-2.5 py-1.5 text-xs font-bold text-neutral-900 ${className}`}>{children}</span>
);

/** 소개 3장. 그림 속 숫자는 설명용 예시다(실제 상품 값 아님) */
const SLIDES: { title: [string, string]; body: string; art: React.ReactNode }[] = [
  {
    title: ["같은 M,", "다른 핏."],
    body: "브랜드마다 같은 사이즈라도 실측이 달라요. 잘 맞는 옷 한 벌만 알려 주시면 다른 옷이 나한테 어떨지 cm로 보여 드릴게요.",
    art: (
      <>
        <svg width="280" height="280" viewBox="0 0 220 220">
          <g transform="translate(110 112) scale(1.12) translate(-110 -108)">
            <path d={TEE} fill="#292524" stroke="#a8a29e" strokeWidth="1.8" strokeLinejoin="round" />
          </g>
          <path d={TEE} className="fm-trace-in" fill="#34d399" fillOpacity="0.22" stroke="#34d399" strokeWidth="2.2" strokeDasharray="6 4" strokeLinejoin="round" />
        </svg>
        <Chip className="left-[12%] top-[26%] bg-white">어깨 −2cm</Chip>
        <Chip className="right-[9%] top-[50%] bg-rose-400">가슴 +3cm</Chip>
        <Chip className="bottom-[9%] right-[20%] bg-rose-400">총장 +4cm</Chip>
      </>
    ),
  },
  {
    title: ["겹쳐 보면", "보여요."],
    body: "내 기준 옷과 상품을 트레이싱지처럼 겹쳐 드려요. 핏 유사도와 가장 비슷한 사이즈, 부위별 차이를 한 화면에서 확인해요.",
    art: (
      <>
        <svg width="260" height="260" viewBox="0 0 220 220">
          <path d={PANTS} fill="#292524" stroke="#a8a29e" strokeWidth="1.8" strokeLinejoin="round" />
          <g transform="translate(110 110) scale(0.86 1.05) translate(-110 -110)">
            <path d={PANTS} fill="#34d399" fillOpacity="0.2" stroke="#34d399" strokeWidth="2.2" strokeDasharray="6 4" strokeLinejoin="round" />
          </g>
        </svg>
        <div className="absolute left-[8%] top-[14%] rounded-2xl bg-white px-3.5 py-2.5 text-neutral-900">
          <p className="text-[11px] font-semibold text-stone-500">핏 유사도</p>
          <p className="text-2xl font-black text-emerald-600">86%</p>
        </div>
        <Chip className="right-[10%] top-[22%] bg-emerald-400">추천 사이즈 L</Chip>
        <Chip className="right-[12%] top-[56%] bg-white">허리 거의 같음</Chip>
        <Chip className="bottom-[8%] left-[14%] bg-rose-400">기장 +3cm</Chip>
      </>
    ),
  },
  {
    title: ["리뷰는", "AI가 정리해요."],
    body: "흩어진 구매 리뷰를 AI가 사이즈·소재 중심으로 요약해요. 내 기준 옷과 비교한 결과도 AI가 쉬운 말로 풀어 드려요.",
    art: (
      <div className="w-[300px] space-y-2.5">
        <div className="rounded-2xl bg-stone-800 p-4">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            리뷰 요약 <span className="rounded bg-violet-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">AI 생성</span>
          </p>
          <p className="mt-2 text-[15px] font-semibold leading-snug">허리는 평소 사이즈, 기장은 조금 길다는 의견이 많아요.</p>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-stone-700">
            <div className="w-[20%] bg-sky-400" />
            <div className="w-[65%] bg-emerald-400" />
            <div className="w-[15%] bg-rose-400" />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-stone-400">
            <span>작아요</span>
            <span>정사이즈</span>
            <span>커요</span>
          </div>
        </div>
        <div className="ml-8 rounded-2xl rounded-tr-sm bg-emerald-400 p-3.5 text-neutral-900">
          <p className="text-[11px] font-bold opacity-70">AI 비교 분석</p>
          <p className="mt-0.5 text-sm font-semibold leading-snug">L 사이즈가 기준 옷과 가장 비슷해요. 기장만 3cm 길어요.</p>
        </div>
      </div>
    ),
  },
];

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
    <Shell dark>
      <div className="flex h-12 shrink-0 items-center justify-end px-5">
        {last ? null : (
          <button onClick={() => goTo(SLIDES.length - 1)} className="py-2 text-sm text-stone-400">
            건너뛰기
          </button>
        )}
      </div>
      <div
        ref={scroller}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((sl, i) => (
          <section key={i} aria-label={`소개 ${i + 1} / ${SLIDES.length}`} className="flex w-full shrink-0 snap-center flex-col">
            <div className="relative flex h-[42vh] max-h-[360px] min-h-[260px] shrink-0 items-center justify-center" aria-hidden>
              {sl.art}
            </div>
            <div className="flex flex-col gap-3 px-7">
              <h1 className="text-[32px] font-black leading-tight">
                {sl.title[0]}
                <br />
                {sl.title[1]}
              </h1>
              <p className="text-[15px] leading-relaxed text-stone-300">{sl.body}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="flex justify-center gap-1.5 py-3" aria-hidden>
        {SLIDES.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-emerald-400" : "w-1.5 bg-stone-600"}`} />
        ))}
      </div>
      <div className="flex shrink-0 flex-col gap-1 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button onClick={last ? onStart : () => goTo(index + 1)} className="h-14 rounded-2xl bg-emerald-400 text-base font-black text-neutral-900">
          {last ? "내 옷으로 시작하기" : "다음"}
        </button>
        <button onClick={onBrowse} className="h-11 text-sm text-stone-300">
          둘러보기만 할게요
        </button>
        {member ? null : (
          <Link href="/login" onClick={() => markOnboardingSeen()} className="py-1.5 text-center text-xs text-stone-500">
            이미 회원이에요? <span className="font-semibold text-stone-300 underline">로그인</span>
          </Link>
        )}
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

  const list = useMemo(() => {
    const query = normalizeQuery(q);
    return products.filter((p) => p.category === category && hasMeasurements(p) && (!query || matchesQuery(p, query))).slice(0, 40);
  }, [category, q]);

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
        <div className="flex h-14 shrink-0 items-center justify-between px-6">
          <span className="text-[13px] font-bold text-stone-500">1 / 2</span>
          <button onClick={browse} className="py-3 text-sm text-stone-600">
            나중에 할게요
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
          <h1 className="mt-2 text-[26px] font-black leading-[1.38]">
            제일 잘 맞는 옷,
            <br />
            FIT MAP에 있나요?
          </h1>
          <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
            {(["top", "bottom"] as Category[]).map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCategory(c);
                  setPicked(null);
                  setSize(null);
                }}
                className={`h-10 rounded-[9px] text-sm ${category === c ? "bg-white font-bold shadow-sm" : "text-stone-600"}`}
              >
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          <label className="mt-3 flex h-12 items-center gap-2.5 rounded-xl border border-stone-200 px-3.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#78716c" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <span className="sr-only">상품 검색</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="브랜드나 상품 이름" className="min-w-0 flex-1 text-sm outline-none" />
          </label>
          <ul className="mt-3 flex flex-col gap-2">
            {list.map((p) => {
              const on = picked?.id === p.id;
              return (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      setPicked(on ? null : p);
                      setSize(null);
                      setError("");
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left ${on ? "border-2 border-emerald-600 bg-emerald-50" : "border border-stone-200"}`}
                  >
                    <ProductImage label="" src={p.imageUrl} alt="" className="h-[52px] w-[52px] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-stone-500">
                        {p.brandName} · {SUB_LABEL[p.subCategory]}
                      </span>
                      <span className="block truncate text-sm font-bold">{p.name}</span>
                    </span>
                  </button>
                  {on ? (
                    <div className="px-1 pb-1 pt-3">
                      <p className="text-[13px] font-bold">가지고 있는 사이즈</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {p.sizes.map((s) => (
                          <button
                            key={s.label}
                            onClick={() => setSize(s.label)}
                            className={`h-10 min-w-[52px] rounded-full px-3 text-sm ${size === s.label ? "bg-neutral-900 font-bold text-white" : "border border-stone-300"}`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
            {list.length === 0 ? <li className="py-8 text-center text-sm text-stone-500">찾는 상품이 없어요.</li> : null}
          </ul>
          <Link
            href={manualHref}
            onClick={() => markOnboardingSeen()}
            replace
            className="mt-4 inline-block py-1.5 text-sm font-bold text-emerald-700 underline"
          >
            목록에 없어요, 직접 잴게요 ›
          </Link>
          {member ? null : <p className="text-xs text-stone-500">직접 재서 등록하는 건 회원 기능이라 로그인 화면으로 가요.</p>}
        </div>
        <div className="shrink-0 border-t border-stone-100 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          {error ? <p className="mb-2 text-sm text-rose-600">{error}</p> : null}
          <button onClick={save} disabled={!picked || !size} className="h-14 w-full rounded-2xl bg-neutral-900 text-base font-bold text-white disabled:bg-stone-300">
            {picked && !size ? "사이즈를 골라 주세요" : "이 옷으로 할게요"}
          </button>
        </div>
      </Shell>
    );
  }

  return <Done productId={savedId} onFinish={() => router.replace("/")} />;
}

/** 3단계: 방금 등록한 기준 옷과, 그 옷 기준으로 유사도가 높은 상품 2개 */
function Done({ productId, onFinish }: { productId: string | null; onFinish: () => void }) {
  const refs = useReferences();
  const source = products.find((p) => p.id === productId) ?? null;
  const ref = source ? primaryOf(refs, source.category) : undefined;
  const candidates = useMemo(() => (source ? products.filter((p) => p.category === source.category && p.id !== source.id && hasMeasurements(p)) : []), [source]);
  const { scored } = useScored(candidates);
  const top = useMemo(() => [...scored].sort(bySimilarity).slice(0, 2), [scored]);

  return (
    <Shell>
      <div className="flex h-14 shrink-0 items-center px-6">
        <span className="text-[13px] font-bold text-stone-500">2 / 2</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
        <h1 className="mt-2 text-[26px] font-black leading-[1.38]">
          이 옷이 기준이 됐어요.
          <br />
          이제 이렇게 보여요
        </h1>
        {ref ? (
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-neutral-900 p-3.5 text-white">
            <ProductImage label="" src={ref.photo ?? null} alt="" className="h-12 w-12 shrink-0 bg-stone-800" />
            <div className="min-w-0">
              <p className="text-xs text-stone-400">
                내 기준 옷{ref.size ? ` · ${ref.size}` : ""}
              </p>
              <p className="truncate text-sm font-bold">{ref.name}</p>
            </div>
          </div>
        ) : null}
        <p className="mt-5 text-sm font-black">이 옷과 핏이 비슷한 상품</p>
        <div className="mt-2.5 grid grid-cols-2 gap-3">
          {top.map((item) => (
            <ProductCard key={item.product.id} item={item} />
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-500">상품을 누르면 트레이싱지로 겹쳐 볼 수 있어요.</p>
      </div>
      <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <button onClick={onFinish} className="h-14 w-full rounded-2xl bg-emerald-600 text-base font-bold text-white">
          FIT MAP 시작하기
        </button>
      </div>
    </Shell>
  );
}

/** 공통 헤더 위를 덮는 전체 화면(모바일 폭 가운데 정렬) */
function Shell({ dark = false, children }: { dark?: boolean; children: React.ReactNode }) {
  return (
    <main className={`fixed inset-0 z-40 ${dark ? "bg-neutral-900 text-white" : "bg-white text-neutral-900"}`}>
      <div className="mx-auto flex h-full max-w-md flex-col">{children}</div>
    </main>
  );
}
