"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import localFont from "next/font/local";
import Link from "next/link";
import { addReference, getLimits, markOnboardingSeen, primaryOf, useReferences } from "@/lib/storage";
import { PLANS, GUEST, canAddRef } from "@/lib/grade";
import { continueAsGuest, getAccount, useAccount } from "@/lib/auth";
import { products, getBrand, hasMeasurements, matchesQuery, normalizeQuery, CATEGORY_LABEL } from "@/lib/data";
import { compareProduct, similarityGrade } from "@/lib/fit";
import { fitSummary } from "@/lib/prompts";
import { simLabel } from "@/components/SimilarityBadge";
import { bySimilarity, useScored } from "@/lib/useSimilarity";
import ProductImage from "@/components/ProductImage";
import type { Category, Measurements, Product, ReferenceGarment } from "@/types/fitmap";

/**
 * 온보딩(앱을 처음 쓰는 기기에서만, 설정에서 다시 보기): FIT MAP의 차별점을 실제 이용 흐름대로 5장으로 보여주고
 * 회원가입 · 로그인 · 비회원으로 이어진다.
 *  1 문제: 사이즈를 비교하려면 상세 페이지를 여러 번 열어야 한다
 *  2 목록에서 바로: 상세 페이지에 들어가기 전, 상품 목록에서 핏 유사도가 보인다
 *  3 하나의 기준: 브랜드가 달라도 내 기준 옷 하나로 비교한다
 *  4 후보 2벌만: 목록에서 좁히고 가까운 상품만 자세히 본다(상세 페이지 5번 → 2번은 예시)
 *  5 시작: 회원가입하고 시작 / 로그인 / 비회원으로 둘러보기. 가입하거나 비회원으로 들어오면 바로 기준 옷 등록(/register)으로 간다.
 * 기준 옷 고르기('FIT MAP 상품 사진에서 고르기' → '이 옷과 핏이 비슷한 상품')는 예전 온보딩 화면을 그대로 쓴다.
 *  - 비회원으로 둘러보기: 바로 고르기 화면
 *  - 회원가입하고 시작 · 로그인(이 기기에 기준 옷이 없을 때): 가입·로그인 뒤 /onboarding?step=pick 으로 돌아와 고르기 화면
 *  - 이미 회원(설정에서 다시 보기): 5장 대신 4장 다음에 바로 고르기 화면
 * 예시 숫자(유사도·추천 사이즈·부위 차이)는 실제 상품 데이터를 fit.ts로 계산한 값이다(지어낸 값 없음). 상품이 없으면 그 부분만 숨긴다.
 */

const syne = localFont({ src: "../fonts/syne-extrabold-fitmap.woff2", weight: "800", display: "block" });

const V = "#5B3DF5";
const L = "#C8F135";

// 예시: 기준 옷(탄산마그네슘 링거 후드집업 Men)과 여러 브랜드 상의
const REF = { id: "P222", size: "Men" };
const PROBLEM = ["P105", "P108", "P180", "P211", "P198"];
const LIST = ["P105", "P108"];
const SPOKES = ["P105", "P108", "P180"];
const FUNNEL = ["P105", "P108", "P211", "P180", "P198"];

const find = (id: string) => products.find((p) => p.id === id) ?? null;
const brandEn = (p: Product) => getBrand(p.brandId)?.nameEn ?? p.brandName;
const IMG = (p: Product) => p.imageUrl ?? "";

/** 상품의 한 사이즈를 기준 옷 모양으로(소개 화면 계산용, 저장하지 않음) */
function asReference(p: Product, size: string): ReferenceGarment | null {
  const s = p.sizes.find((x) => x.label === size);
  if (!s) return null;
  const m: Measurements = {};
  for (const [k, v] of Object.entries(s.measurements)) if (typeof v === "number") m[k as keyof Measurements] = v;
  return { id: `example-${p.id}`, name: p.name, brandName: p.brandName, category: p.category, subCategory: p.subCategory, size, measurements: m, measurementBasis: p.measurementBasis ?? {}, inputMethod: "from_product", sourceProductId: p.id, isPrimary: true, createdAt: "" };
}

type Scored = { p: Product; sim: number; grade: string; size: string; summary: string | null };

/** 예시 상품들을 기준 옷과 비교한 결과(실제 계산) */
function useExamples() {
  return useMemo(() => {
    const refProduct = find(REF.id);
    const ref = refProduct ? asReference(refProduct, REF.size) : null;
    const scored = new Map<string, Scored>();
    if (ref) {
      for (const id of new Set([...PROBLEM, ...LIST, ...SPOKES, ...FUNNEL])) {
        const p = find(id);
        if (!p || p.category !== ref.category) continue;
        const r = compareProduct(ref, p);
        const best = r.bySize.find((s) => s.sizeLabel === r.recommendedSize);
        if (!best || best.similarity === null) continue;
        scored.set(id, { p, sim: best.similarity, grade: similarityGrade(best.similarity) ?? "", size: best.sizeLabel, summary: fitSummary(best.diffs) });
      }
    }
    return { refProduct, scored };
  }, []);
}

function Thumb({ p, className = "", style }: { p: Product; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`flex items-center justify-center overflow-hidden bg-neutral-100 ${className}`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={IMG(p)} alt="" className="max-h-[88%] max-w-[88%] object-contain" />
    </div>
  );
}

const Kick = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <p className="flex items-center gap-1.5 text-[12px] font-extrabold" style={{ color: V }}>
    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] text-white" style={{ background: V }}>
      {n}
    </span>
    {children}
  </p>
);
const Em = ({ children }: { children: React.ReactNode }) => <em className="not-italic" style={{ color: V }}>{children}</em>;
const H1 = ({ children }: { children: React.ReactNode }) => <h1 className="mt-2 text-[25px] font-black leading-[1.3] tracking-[-0.02em]">{children}</h1>;
const Desc = ({ children }: { children: React.ReactNode }) => <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-500">{children}</p>;
const Stage = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative mt-4 rounded-[18px] bg-[#f7f6f3] ${className}`}>{children}</div>
);

// ---------- 1. 문제 ----------
function SlideProblem({ scored }: { scored: Map<string, Scored> }) {
  const items = PROBLEM.map((id) => scored.get(id)?.p ?? find(id)).filter((p): p is Product => p !== null);
  return (
    <>
      <H1>
        사이즈 비교하려고
        <br />
        상세 페이지 <Em>몇 번</Em> 들어가세요?
      </H1>
      <Desc>브랜드마다 사이즈표 위치도, 재는 법도 달라요. 옷 5벌을 비교하려면 상세 페이지 5개를 열어 실측을 하나씩 대조해야 해요.</Desc>
      {items.length ? (
        <Stage className="h-[330px] overflow-hidden">
          {items.map((p, k) => (
            <div
              key={p.id}
              className="absolute flex gap-2.5 rounded-[14px] bg-white p-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
              style={{ left: 14 + k * 10, right: 54 - k * 10, top: 14 + k * 48, height: 150, zIndex: k }}
            >
              <Thumb p={p} className="h-20 w-[62px] shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-extrabold uppercase">{brandEn(p)}</p>
                <span className="mt-1.5 block h-1.5 w-4/5 rounded-full bg-neutral-200" />
                <span className="mt-1 block h-1.5 w-1/2 rounded-full bg-neutral-200" />
                {k === items.length - 1 ? <p className="mt-2.5 text-[10.5px] font-bold text-neutral-500">사이즈표 찾는 중… ↓</p> : null}
              </div>
              <span className="text-[11px] font-black text-neutral-300">
                {k + 1}/{items.length}
              </span>
            </div>
          ))}
        </Stage>
      ) : null}
    </>
  );
}

// ---------- 2. 목록에서 바로 ----------
function SlideList({ scored }: { scored: Map<string, Scored> }) {
  const items = LIST.map((id) => scored.get(id)).filter((s): s is Scored => !!s);
  return (
    <>
      <Kick n={1}>목록에서 바로</Kick>
      <H1>
        상세 페이지 열기 전에,
        <br />
        <Em>목록에서</Em> 핏이 보여요.
      </H1>
      <Desc>상품마다 내 옷과의 핏 유사도가 붙어 있어요. 가격·사진처럼 핏도 한눈에 비교해요.</Desc>
      {items.length ? (
        <Stage className="p-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            {items.map((s, i) => (
              <div key={s.p.id}>
                <Thumb p={s.p} className="aspect-[3/4] rounded-xl" />
                <p className="mt-1.5 truncate text-[10px] font-extrabold uppercase">{brandEn(s.p)}</p>
                <p className="line-clamp-2 h-7 text-[11px] leading-[1.3] text-neutral-600">{s.p.name}</p>
                <span
                  className="mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-extrabold"
                  style={i === 0 ? { background: L, color: "#111", outline: `2px solid ${V}`, outlineOffset: 2 } : { background: "#F0EDFF", color: V, outline: `2px solid ${V}`, outlineOffset: 2 }}
                >
                  유사도 {s.sim}% · {s.grade}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3.5 flex items-center gap-2 text-[12px] font-bold text-neutral-600">
            <span className="h-2 w-2 rounded-full" style={{ background: V }} />
            정렬 기본값이 &apos;핏 유사도 높은 순&apos;이에요
          </p>
        </Stage>
      ) : null}
    </>
  );
}

// ---------- 3. 하나의 기준 ----------
function SlideOneRef({ refProduct, scored }: { refProduct: Product | null; scored: Map<string, Scored> }) {
  const spokes = SPOKES.map((id) => scored.get(id)).filter((s): s is Scored => !!s);
  const ys = [36, 152, 270];
  return (
    <>
      <Kick n={2}>하나의 기준</Kick>
      <H1>
        브랜드가 달라도,
        <br />
        기준은 <Em>내 옷 하나</Em>예요.
      </H1>
      <Desc>사이즈표가 제각각인 브랜드들을 잘 맞았던 내 옷 한 벌에 대 보고, 같은 잣대로 비교해요.</Desc>
      {refProduct && spokes.length ? (
        <Stage className="h-[360px]">
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 335 360" preserveAspectRatio="none" aria-hidden>
            <g fill="none" stroke={V} strokeWidth={1.6} strokeDasharray="5 4">
              {spokes.map((_, i) => (
                <path key={i} d={`M118 180 C 150 ${180 + (ys[i] + 26 - 180) * 0.5}, 170 ${ys[i] + 26}, 190 ${ys[i] + 26}`} />
              ))}
            </g>
          </svg>
          <div className="absolute left-3.5 top-[110px] w-[110px] rounded-[14px] border-2 border-dashed bg-white p-2" style={{ borderColor: V }}>
            <Thumb p={refProduct} className="aspect-square rounded-lg" />
            <p className="mt-1.5 truncate text-[10.5px] font-extrabold">{refProduct.name}</p>
            <p className="text-[10px] text-neutral-500">
              {REF.size} · {refProduct.brandName}
            </p>
            <span className="absolute -top-2.5 left-2.5 rounded-full bg-[#111] px-2 py-0.5 text-[10px] font-extrabold" style={{ color: L }}>
              내 기준 옷
            </span>
          </div>
          {spokes.map((s, i) => (
            <div key={s.p.id} className="absolute flex w-[150px] items-center gap-2 rounded-xl bg-white p-[7px] shadow-[0_4px_12px_rgba(0,0,0,0.06)]" style={{ left: "calc(100% - 159px)", top: ys[i] }}>
              <Thumb p={s.p} className="h-12 w-10 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <p className="truncate text-[9.5px] font-extrabold uppercase">{brandEn(s.p)}</p>
                <p className="text-[18px] font-black" style={{ color: V }}>
                  {s.sim}%
                </p>
              </div>
            </div>
          ))}
        </Stage>
      ) : null}
    </>
  );
}

// ---------- 4. 후보 2벌만 ----------
function SlideFunnel({ scored }: { scored: Map<string, Scored> }) {
  const items = FUNNEL.map((id) => scored.get(id)).filter((s): s is Scored => !!s);
  const top = [...items].sort((a, b) => b.sim - a.sim).slice(0, 2).map((s) => s.p.id);
  const best = items.find((s) => s.p.id === top[0]);
  return (
    <>
      <Kick n={3}>탐색 시간 줄이기</Kick>
      <H1>
        다 열어 볼 필요 없이,
        <br />
        <Em>가까운 2벌만</Em> 자세히.
      </H1>
      <Desc>목록에서 후보를 좁히고, 상세 페이지에서는 트레이싱지로 어디가 얼마나 다른지만 확인해요.</Desc>
      {items.length >= 3 && best ? (
        <Stage className="p-3.5">
          <div className="flex gap-1.5">
            {items.map((s) => {
              const hi = top.includes(s.p.id);
              return (
                <div key={s.p.id} className={`flex-1 ${hi ? "" : "opacity-30 grayscale"}`}>
                  <Thumb p={s.p} className="aspect-[3/4] rounded-lg" style={hi ? { boxShadow: `inset 0 0 0 2.5px ${V}` } : undefined} />
                  <p className="mt-1 text-center text-[10px] font-extrabold" style={{ color: hi ? V : "#999" }}>
                    {s.sim}%
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mb-2.5 mt-3 flex items-center gap-2">
            <span className="text-[12px] font-extrabold text-neutral-400 line-through">상세 페이지 {items.length}번</span>
            <span className="font-black" style={{ color: V }}>
              →
            </span>
            <span className="rounded-md px-2 py-0.5 text-[13px] font-black" style={{ background: L }}>
              2번
            </span>
            <span className="text-[10.5px] text-neutral-400">(예시)</span>
          </p>
          <div className="flex items-center gap-3 rounded-xl bg-white p-2.5">
            <Thumb p={best.p} className="h-[110px] w-[110px] shrink-0 rounded-lg" />
            <div className="min-w-0">
              <p className="text-[11px] text-neutral-500">추천 사이즈</p>
              <p className="text-[24px] font-black leading-tight">{best.size}</p>
              <p className="text-[20px] font-black leading-tight" style={{ color: V }}>
                {best.sim}%
              </p>
              {best.summary ? <p className="mt-1 text-[10.5px] leading-snug text-neutral-600">{best.summary}</p> : null}
            </div>
          </div>
        </Stage>
      ) : null}
    </>
  );
}

// ---------- 5. 시작 ----------
function SlideStart({ member }: { member: boolean }) {
  return (
    <>
      <h1 className="mt-1.5 text-[25px] font-black leading-[1.3] tracking-[-0.02em]">
        잘 맞던 옷 한 벌,
        <br />
        <Em>FIT MAP</Em>에 맡겨 주세요.
      </h1>
      <Desc>{member ? "이제 잘 맞았던 옷을 기준 옷으로 등록해 볼까요?" : "회원이 되면 내 옷 기준으로 바로 비교를 시작할 수 있어요."}</Desc>
      {member ? null : (
        <div className="mt-[18px] rounded-[18px] border-[1.5px] border-neutral-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-black">회원 혜택</span>
            <span className="rounded-full px-2 py-0.5 text-[11px] font-extrabold" style={{ background: L }}>
              {PLANS.beginner.name} 무료
            </span>
          </div>
          <ul className="mt-3 space-y-[11px] text-[13.5px] font-semibold">
            <li>
              ✓&nbsp; 핏 비교{" "}
              <b style={{ color: V }}>
                {PLANS.beginner.compares}회
              </b>{" "}
              무료
            </li>
            <li>✓&nbsp; 내 옷을 직접 재서 기준 옷으로 등록</li>
            <li>✓&nbsp; 찜하고 리뷰 남기기</li>
          </ul>
          <p className="mt-3.5 border-t border-dashed border-neutral-200 pt-3 text-[12px] text-neutral-400">
            비회원은 FIT MAP 상품 중 기준 옷 {GUEST.refLimit}벌, 핏 비교 {GUEST.compares}회만 해 볼 수 있어요.
          </p>
        </div>
      )}
    </>
  );
}

const btn = "flex h-[52px] w-full items-center justify-center rounded-[14px] text-[15px] font-extrabold";

export default function OnboardingView() {
  const router = useRouter();
  const account = useAccount();
  const member = account?.mode === "member";
  const refs = useReferences();
  const { refProduct, scored } = useExamples();
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  // 회원가입·로그인을 마치고 돌아오면(/onboarding?step=pick) 바로 기준 옷 고르기부터 보여준다
  const params = useSearchParams();
  const [step, setStep] = useState<"intro" | "pick" | "done">(params.get("step") === "pick" ? "pick" : "intro");
  const [savedId, setSavedId] = useState<string | null>(null);

  const slides = [
    <SlideProblem key="p" scored={scored} />,
    <SlideList key="l" scored={scored} />,
    <SlideOneRef key="r" refProduct={refProduct} scored={scored} />,
    <SlideFunnel key="f" scored={scored} />,
    ...(member ? [] : [<SlideStart key="s" member={member} />]),
  ];
  const last = index === slides.length - 1;
  const goTo = (i: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  // 가입·비회원으로 들어오면 곧바로 기준 옷 고르기(사진 목록). 로그인은 이 기기에 기준 옷이 없을 때만 고르기로, 있으면 홈으로
  const PICK = "/onboarding?step=pick";
  const signup = () => {
    markOnboardingSeen();
    router.push(`/signup?next=${encodeURIComponent(PICK)}`);
  };
  const login = () => {
    markOnboardingSeen();
    router.push(`/login?next=${encodeURIComponent((refs ?? []).length ? "/" : PICK)}`);
  };
  const guest = async () => {
    markOnboardingSeen();
    if ((await getAccount()) === null) continueAsGuest();
    setStep("pick");
  };
  // '나중에 할게요': 로그인·비회원 선택 전이면 비회원으로 홈에 간다
  const later = async () => {
    markOnboardingSeen();
    if ((await getAccount()) === null) continueAsGuest();
    router.replace("/");
  };

  if (step === "pick")
    return (
      <PickStep
        member={member}
        onLater={later}
        onSaved={(id) => {
          markOnboardingSeen();
          setSavedId(id);
          setStep("done");
        }}
      />
    );
  if (step === "done") return <DoneStep productId={savedId} onFinish={() => router.replace("/")} />;

  return (
    <main className="fixed inset-0 z-40 bg-white text-black">
      <div className="mx-auto flex h-full max-w-md flex-col">
        <div className="flex shrink-0 gap-1 px-5 pt-3" aria-hidden>
          {slides.map((_, i) => (
            <span key={i} className={`h-[3px] flex-1 rounded-full transition-colors ${i <= index ? "bg-black" : "bg-neutral-200"}`} />
          ))}
        </div>
        <div className="flex h-12 shrink-0 items-center justify-between px-5">
          <span className={`${syne.className} text-[15px] tracking-[-0.01em]`}>
            FIT<span style={{ color: V }}>/</span>MAP
          </span>
          {last ? null : (
            <button onClick={() => (member ? setStep("pick") : goTo(slides.length - 1))} className="py-2 text-[13px] font-semibold text-neutral-400">
              건너뛰기
            </button>
          )}
        </div>
        <div
          ref={scroller}
          onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((s, i) => (
            <section key={i} aria-label={`소개 ${i + 1} / ${slides.length}`} className="w-full shrink-0 snap-center overflow-y-auto px-5 pt-1.5">
              {s}
            </section>
          ))}
        </div>
        <div className="shrink-0 px-5 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-3">
          {member ? (
            <button onClick={() => (last ? setStep("pick") : goTo(index + 1))} className={`${btn} ${last ? "text-white" : "bg-black text-white"}`} style={last ? { background: V } : undefined}>
              {last ? "내 기준 옷 고르기" : "다음"}
            </button>
          ) : !last ? (
            <>
              <button onClick={() => goTo(index + 1)} className={`${btn} bg-black text-white`}>
                다음
              </button>
              {member ? null : (
                <p className="mt-3 text-center text-[12.5px] text-neutral-500">
                  이미 회원이에요?{" "}
                  <button onClick={login} className="font-bold text-black underline underline-offset-2">
                    로그인
                  </button>
                </p>
              )}
            </>
          ) : (
            <>
              <button onClick={signup} className={`${btn} text-white`} style={{ background: V }}>
                회원가입하고 시작하기
              </button>
              <button onClick={login} className={`${btn} mt-2 border-[1.5px] border-neutral-200 bg-white text-black`}>
                이미 회원이에요 · 로그인
              </button>
              <p className="mt-3 text-center">
                <button onClick={guest} className="text-[12.5px] text-neutral-500 underline underline-offset-2">
                  비회원으로 둘러보기
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}


// ---------- 기준 옷 고르기 · 비슷한 상품(예전 온보딩 화면을 그대로 옮김) ----------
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

const OLD_BTN = "flex h-[52px] w-full items-center justify-center text-[15px] font-bold";
const OLD_BLACK = `${OLD_BTN} bg-black text-white disabled:bg-neutral-200 disabled:text-neutral-400`;

/** FIT MAP 상품 사진 목록에서 가장 잘 맞았던 옷과 사이즈를 골라 기준 옷으로 등록 */
function PickStep({ member, onLater, onSaved }: { member: boolean; onLater: () => void; onSaved: (productId: string) => void }) {
  const refs = useReferences();
  const [category, setCategory] = useState<Category>("top");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Product | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [error, setError] = useState("");
  // 목록에 없는 옷을 직접 재서 등록하기: 회원 기능이라 비회원이면 로그인 뒤 등록 화면으로
  const manualHref = member ? "/register" : "/login?next=/register";

  const list = useMemo(() => {
    const query = normalizeQuery(q);
    return products.filter((p) => p.category === category && hasMeasurements(p) && (!query || matchesQuery(p, query))).slice(0, 60);
  }, [category, q]);

  const save = async () => {
    if (!picked || !size) return;
    const s = picked.sizes.find((x) => x.label === size);
    if (!s) return;
    const limits = getLimits(member);
    if (!canAddRef(limits.compareLeft, limits.refLimit, refs ?? [])) {
      return setError("지금은 기준 옷을 새로 등록할 수 없어요. 마이페이지에서 등록한 옷을 확인해 주세요.");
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
    if ((await getAccount()) === null) continueAsGuest();
    onSaved(picked.id);
  };

    return (
      <Shell>
        <TopBar
          right={
            <button onClick={onLater} className="py-2 text-[13px] text-neutral-400">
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
            <button onClick={save} disabled={!size} className={`${OLD_BLACK} mt-4`}>
              {size ? "이 옷으로 할게요" : "사이즈를 골라 주세요"}
            </button>
          </div>
        ) : (
          <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <button disabled className={OLD_BLACK}>
              옷을 골라 주세요
            </button>
          </div>
        )}
      </Shell>
    );
}

/** 마지막: 방금 등록한 기준 옷과, 그 옷 기준으로 유사도가 높은 상품 6개 */
function DoneStep({ productId, onFinish }: { productId: string | null; onFinish: () => void }) {
  const refs = useReferences();
  const source = products.find((p) => p.id === productId) ?? null;
  const ref = source ? primaryOf(refs, source.category) : undefined;
  const candidates = useMemo(() => (source ? products.filter((p) => p.category === source.category && p.id !== source.id && hasMeasurements(p)) : []), [source]);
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
                <span className="absolute bottom-1.5 left-1.5 bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">{simLabel(similarity)}</span>
              </span>
              <span className="mt-1 block truncate text-[10px] font-bold uppercase">{brandEn(p)}</span>
              <span className="block truncate text-[11px] text-neutral-500">{p.name}</span>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-neutral-400">상품을 누르면 트레이싱지로 겹쳐 볼 수 있어요. 실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요.</p>
      </div>
      <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <button onClick={onFinish} className={OLD_BLACK}>
          FIT MAP 시작하기
        </button>
      </div>
    </Shell>
  );
}
