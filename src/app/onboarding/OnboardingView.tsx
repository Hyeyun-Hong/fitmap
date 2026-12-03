"use client";
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { markOnboardingSeen } from "@/lib/storage";
import { getAccount } from "@/lib/auth";

/** 상의 윤곽(그림 전용). 실측 계산과는 상관없는 소개용 도식 */
const TEE = "M70 30 L95 22 Q110 34 125 22 L150 30 L182 58 L166 80 L150 70 L150 168 L70 168 L70 70 L54 80 L38 58 Z";

function SlideRef() {
  return (
    <svg viewBox="0 0 220 200" className="h-full w-full" aria-hidden>
      <path d={TEE} fill="#ecfdf5" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" />
      {/* 어깨 · 가슴 · 총장 자 */}
      <g stroke="#111827" strokeWidth="1.5" fill="none">
        <path d="M74 14 H146" />
        <path d="M74 10 V18 M146 10 V18" />
        <path d="M70 92 H150" strokeDasharray="4 3" />
        <path d="M196 30 V168" />
        <path d="M192 30 H200 M192 168 H200" />
      </g>
      <g fontSize="10" fontWeight="700" fill="#111827" textAnchor="middle">
        <text x="110" y="9">어깨</text>
        <text x="110" y="87">가슴</text>
        <text x="207" y="103" transform="rotate(90 207 103)">총장</text>
      </g>
      <rect x="84" y="118" width="52" height="20" rx="10" fill="#111827" />
      <text x="110" y="132" fontSize="10" fontWeight="700" fill="#fff" textAnchor="middle">
        내 기준 옷
      </text>
    </svg>
  );
}

function SlideOverlay() {
  return (
    <svg viewBox="0 0 220 200" className="h-full w-full" aria-hidden>
      {/* 비교 상품(회색)이 조금 더 크고, 내 기준 옷(초록 점선)이 위에 겹친다 */}
      <g transform="translate(110 100) scale(1.1) translate(-110 -96)">
        <path d={TEE} fill="#e5e7eb" stroke="#6b7280" strokeWidth="2" strokeLinejoin="round" />
      </g>
      <path d={TEE} fill="#6ee7b7" fillOpacity="0.35" stroke="#059669" strokeWidth="2.5" strokeDasharray="6 4" strokeLinejoin="round" />
      <rect x="128" y="176" width="64" height="18" rx="9" fill="#e11d48" />
      <text x="160" y="189" fontSize="10" fontWeight="700" fill="#fff" textAnchor="middle">
        총장 +4cm
      </text>
      <rect x="22" y="96" width="58" height="18" rx="9" fill="#e11d48" />
      <text x="51" y="109" fontSize="10" fontWeight="700" fill="#fff" textAnchor="middle">
        가슴 +3cm
      </text>
    </svg>
  );
}

function SlideResult() {
  return (
    <svg viewBox="0 0 220 200" className="h-full w-full" aria-hidden>
      <rect x="30" y="16" width="160" height="168" rx="16" fill="#fff" stroke="#e5e7eb" strokeWidth="2" />
      <text x="46" y="44" fontSize="10" fill="#6b7280">
        추천 사이즈
      </text>
      <text x="46" y="76" fontSize="30" fontWeight="900" fill="#111827">
        L
      </text>
      <text x="174" y="44" fontSize="10" fill="#6b7280" textAnchor="end">
        핏 유사도
      </text>
      <rect x="110" y="58" width="64" height="8" rx="4" fill="#e5e7eb" />
      <rect x="110" y="58" width="48" height="8" rx="4" fill="#10b981" />
      <rect x="46" y="96" width="128" height="34" rx="8" fill="#f5f5f5" />
      <rect x="56" y="106" width="70" height="5" rx="2.5" fill="#9ca3af" />
      <rect x="56" y="116" width="100" height="5" rx="2.5" fill="#d1d5db" />
      <text x="46" y="148" fontSize="10" fontWeight="700" fill="#111827">
        리뷰 요약
      </text>
      <rect x="46" y="156" width="110" height="5" rx="2.5" fill="#d1d5db" />
      <rect x="46" y="166" width="80" height="5" rx="2.5" fill="#d1d5db" />
    </svg>
  );
}

const SLIDES: { title: ReactNode; body: string; art: ReactNode }[] = [
  {
    title: (
      <>
        만족했던 옷 한 벌이
        <br />
        내 사이즈 기준이 돼요
      </>
    ),
    body: "잘 맞았던 옷의 실측을 등록해 주세요. FIT MAP에 있는 상품이면 사이즈만 고르면 실측이 채워져요.",
    art: <SlideRef />,
  },
  {
    title: (
      <>
        다른 브랜드 옷과
        <br />
        실측을 겹쳐 봐요
      </>
    ),
    body: "트레이싱지처럼 내 옷 위에 상품을 겹쳐서 어디가 크고 작은지 cm 단위로 보여 드려요.",
    art: <SlideOverlay />,
  },
  {
    title: (
      <>
        비슷한 사이즈와
        <br />
        리뷰 요약을 한 번에
      </>
    ),
    body: "핏 유사도와 가장 비슷한 사이즈, 리뷰 요약을 확인하고 공식 페이지에서 구매하면 돼요.",
    art: <SlideResult />,
  },
];

export default function OnboardingView() {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  const go = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const finish = async () => {
    markOnboardingSeen();
    // 이미 로그인했거나 비회원을 고른 사람은 홈으로, 아니면 로그인으로
    const account = await getAccount();
    router.replace(account === null ? "/login" : "/");
  };

  return (
    // 공통 헤더 위를 덮는 전체 화면(모바일 폭 가운데 정렬)
    <main className="fixed inset-0 z-40 bg-white">
      <div className="mx-auto flex h-full max-w-md flex-col">
        <div className="flex h-14 items-center justify-end px-5">
          {last ? null : (
            <button onClick={finish} className="text-sm text-neutral-400">
              건너뛰기
            </button>
          )}
        </div>
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
          className="flex flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SLIDES.map((s, i) => (
            <section key={i} className="flex w-full shrink-0 snap-center flex-col justify-center px-8 pb-6" aria-label={`소개 ${i + 1}/${SLIDES.length}`}>
              <div className="mx-auto aspect-[11/10] w-full max-w-[300px]">{s.art}</div>
              <h1 className="mt-8 text-2xl font-black leading-snug">{s.title}</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-neutral-500">{s.body}</p>
            </section>
          ))}
        </div>
        <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <div className="mb-5 flex justify-center gap-2">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                aria-label={`${i + 1}번째 소개`}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-neutral-900" : "w-2 bg-neutral-300"}`}
              />
            ))}
          </div>
          <button onClick={() => (last ? finish() : go(index + 1))} className="w-full rounded-xl bg-neutral-900 py-4 text-[15px] font-bold text-white">
            {last ? "시작하기" : "다음"}
          </button>
        </div>
      </div>
    </main>
  );
}
