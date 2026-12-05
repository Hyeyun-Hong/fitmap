"use client";
import { useMemo, useState } from "react";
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
 * 온보딩(H안): 소개 한 장 → 기준 옷 고르기 → 그 옷 기준으로 비슷한 상품 보여 주기.
 * 온보딩을 마치면 첫 기준 옷이 등록돼 있다. 로그인은 강요하지 않고 비회원으로 시작한다(로그인은 마이페이지·설정에서).
 * 비회원은 FIT MAP 상품만 기준 옷으로 고를 수 있고, 직접 재서 등록하는 건 회원 기능이다.
 */

const TEE = "M70 40 L95 30 Q110 44 125 30 L150 40 L184 70 L166 92 L150 82 L150 186 L70 186 L70 82 L54 92 L36 70 Z";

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
    return (
      <Shell dark>
        <div className="relative flex h-[46vh] max-h-[400px] min-h-[300px] shrink-0 items-center justify-center" aria-hidden>
          <svg width="280" height="280" viewBox="0 0 220 220">
            <g transform="translate(110 112) scale(1.12) translate(-110 -108)">
              <path d={TEE} fill="#292524" stroke="#a8a29e" strokeWidth="1.8" strokeLinejoin="round" />
            </g>
            <path d={TEE} className="fm-trace-in" fill="#34d399" fillOpacity="0.22" stroke="#34d399" strokeWidth="2.2" strokeDasharray="6 4" strokeLinejoin="round" />
          </svg>
          <span className="absolute left-[12%] top-[26%] rounded-full bg-white px-2.5 py-1.5 text-xs font-bold text-neutral-900">어깨 −2cm</span>
          <span className="absolute right-[9%] top-[50%] rounded-full bg-rose-400 px-2.5 py-1.5 text-xs font-bold text-neutral-900">가슴 +3cm</span>
          <span className="absolute bottom-[9%] right-[20%] rounded-full bg-rose-400 px-2.5 py-1.5 text-xs font-bold text-neutral-900">총장 +4cm</span>
        </div>
        <div className="flex flex-col gap-3.5 px-7">
          <h1 className="text-[34px] font-black leading-tight">
            같은 M,
            <br />
            다른 핏.
          </h1>
          <p className="text-[15px] leading-relaxed text-stone-300">잘 맞는 옷 한 벌만 알려 주세요. 다른 옷이 나한테 어떨지 cm로 보여 드릴게요.</p>
        </div>
        <div className="mt-auto flex flex-col gap-1 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
          <button onClick={() => setStep("pick")} className="h-14 rounded-2xl bg-emerald-400 text-base font-black text-neutral-900">
            내 옷으로 시작하기
          </button>
          <button onClick={browse} className="h-11 text-sm text-stone-300">
            둘러보기만 할게요
          </button>
          {member ? null : (
            <Link href="/login" onClick={() => markOnboardingSeen()} className="py-2 text-center text-xs text-stone-500">
              이미 회원이에요? <span className="font-semibold text-stone-300 underline">로그인</span>
            </Link>
          )}
        </div>
      </Shell>
    );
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
