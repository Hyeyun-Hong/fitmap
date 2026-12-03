"use client";
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { markOnboardingSeen } from "@/lib/storage";
import { continueAsGuest, getAccount } from "@/lib/auth";

/**
 * 온보딩 3장(기능 하이라이트 안내형). 앱 화면 일부를 보여 주고 봐야 할 곳 하나를 초록 테두리와 말풍선으로 짚는다.
 * 그림 속 숫자(82%, 4cm 등)는 소개용 예시이고 실제 상품 값이 아니다.
 */

const TEE = "M70 40 L95 30 Q110 44 125 30 L150 40 L184 70 L166 92 L150 82 L150 186 L70 186 L70 82 L54 92 L36 70 Z";
// 강조 테두리(초록 3px + 연한 바깥 띠)
const RING = "shadow-[0_0_0_3px_#10b981,0_0_0_9px_rgba(16,185,129,0.18)]";

/** 회색 칸 안에 아래가 잘린 휴대폰 화면 */
function PhoneCrop({ children }: { children: ReactNode }) {
  return (
    <div className="mx-5 mt-7 flex h-[400px] justify-center overflow-hidden rounded-3xl bg-zinc-100 pt-7" aria-hidden>
      <div className="relative flex h-[440px] w-[260px] flex-col gap-3 rounded-t-[26px] border border-b-0 border-zinc-200 bg-white p-4">{children}</div>
    </div>
  );
}

function Tip({ className, children }: { className: string; children: ReactNode }) {
  return <div className={`absolute whitespace-nowrap rounded-[10px] bg-neutral-900 px-3 py-2 text-xs font-bold text-white ${className}`}>{children}</div>;
}

function SlideRegister() {
  return (
    <PhoneCrop>
      <p className="text-center text-[13px] font-black">기준 옷 등록</p>
      <div className="grid grid-cols-2 gap-1.5 text-center text-[11px] font-bold">
        <span className="rounded-lg bg-neutral-900 py-1.5 text-white">상의</span>
        <span className="rounded-lg border border-zinc-200 py-1.5">하의</span>
      </div>
      <div className={`rounded-xl bg-neutral-50 p-3 ${RING}`}>
        <p className="text-xs font-black">FIT MAP 상품에서 불러오기</p>
        <div className="mt-2 flex gap-1.5 text-[10px]">
          <span className="rounded-full border border-zinc-300 px-2.5 py-0.5">S</span>
          <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-white">M</span>
          <span className="rounded-full border border-zinc-300 px-2.5 py-0.5">L</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 opacity-45">
        <div className="h-[30px] rounded-lg border border-zinc-200" />
        <div className="h-[30px] rounded-lg border border-zinc-200" />
        <div className="h-[30px] rounded-lg border border-zinc-200" />
      </div>
      <Tip className="left-[34px] top-[158px]">여기서 고르면 실측이 채워져요</Tip>
    </PhoneCrop>
  );
}

function SlideOverlay() {
  return (
    <PhoneCrop>
      <p className="text-[13px] font-black">트레이싱지 겹쳐 보기</p>
      <div className="flex h-[210px] items-center justify-center rounded-xl bg-green-50">
        <svg width="190" height="190" viewBox="0 0 220 220">
          <g transform="translate(110 112) scale(1.12) translate(-110 -108)">
            <path d={TEE} fill="#e7e5e4" stroke="#78716c" strokeWidth="2" strokeLinejoin="round" />
          </g>
          <path d={TEE} fill="#6ee7b7" fillOpacity="0.45" stroke="#059669" strokeWidth="2.5" strokeDasharray="6 4" strokeLinejoin="round" />
          <path d="M70 186 L150 186 L152 200 L68 200 Z" fill="#e11d48" fillOpacity="0.3" />
        </svg>
      </div>
      <div className={`flex justify-between rounded-lg px-2.5 py-2 text-[11px] font-bold ${RING}`}>
        <span>총장</span>
        <span className="text-rose-700">4cm 길어요</span>
      </div>
      <div className="flex justify-between rounded-lg border border-zinc-200 px-2.5 py-2 text-[11px] opacity-45">
        <span>가슴단면</span>
        <span>3cm 커요</span>
      </div>
      <Tip className="right-3.5 top-[228px]">몇 cm 차이인지 바로 보여요</Tip>
    </PhoneCrop>
  );
}

function SlideResult() {
  return (
    <PhoneCrop>
      <div className={`flex items-end justify-between rounded-xl p-3 ${RING}`}>
        <div>
          <p className="text-[10px] text-stone-600">추천 사이즈</p>
          <p className="mt-0.5 text-3xl font-black leading-none">L</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-stone-600">핏 유사도</p>
          <p className="mt-0.5 text-xl font-black">82%</p>
        </div>
      </div>
      <div className="mt-9 rounded-xl bg-neutral-50 p-3">
        <p className="text-[11px] font-black">AI 리뷰 요약</p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-stone-700">기장이 길다는 후기가 많고, 어깨는 정사이즈라는 의견이 많아요.</p>
      </div>
      <div className="flex h-[34px] items-center justify-center rounded-[10px] bg-neutral-900 text-[11px] font-bold text-white opacity-45">공식 페이지에서 보기</div>
      <Tip className="left-[26px] top-[88px]">내 옷과 가장 비슷한 사이즈예요</Tip>
    </PhoneCrop>
  );
}

const SLIDES: { title: ReactNode; body: string; art: ReactNode }[] = [
  {
    title: (
      <>
        잘 맞았던 옷을
        <br />
        먼저 등록해 주세요
      </>
    ),
    body: "FIT MAP에 있는 옷이면 사이즈만 고르면 실측이 자동으로 채워져요.",
    art: <SlideRegister />,
  },
  {
    title: (
      <>
        사고 싶은 옷과
        <br />
        겹쳐서 비교해요
      </>
    ),
    body: "초록 점선이 내 옷이에요. 빨간 곳은 상품이 더 큰 부분이에요.",
    art: <SlideOverlay />,
  },
  {
    title: (
      <>
        비슷한 사이즈와 리뷰를
        <br />한 번에 확인해요
      </>
    ),
    body: "마음에 들면 공식 페이지에서 구매하면 돼요.",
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
  // 건너뛰기: 로그인 화면으로(이미 로그인했거나 비회원을 고른 사람은 홈으로)
  const skip = async () => {
    markOnboardingSeen();
    router.replace((await getAccount()) === null ? "/login" : "/");
  };
  // 기준 옷 등록하고 시작하기: 로그인(또는 회원가입·비회원 선택) 뒤 기준 옷 등록 화면으로
  const startRegister = async () => {
    markOnboardingSeen();
    router.replace((await getAccount()) === null ? "/login?next=/register" : "/register");
  };
  // 먼저 둘러볼게요: 로그인 화면 없이 비회원으로 홈에(로그인 화면의 '비회원으로 둘러보기'와 같다)
  const browse = async () => {
    markOnboardingSeen();
    if ((await getAccount()) === null) continueAsGuest();
    router.replace("/");
  };

  return (
    // 공통 헤더 위를 덮는 전체 화면(모바일 폭 가운데 정렬)
    <main className="fixed inset-0 z-40 bg-white">
      <div className="mx-auto flex h-full max-w-md flex-col">
        <div className="flex h-14 shrink-0 items-center justify-end px-5">
          {last ? null : (
            <button onClick={skip} className="px-1 py-3 text-sm text-stone-600">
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
          className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SLIDES.map((s, i) => (
            <section key={i} className="w-full shrink-0 snap-center overflow-y-auto" aria-label={`소개 ${i + 1}/${SLIDES.length}`}>
              <div className="px-7 pt-3">
                <h1 className="text-[26px] font-black leading-[1.38]">{s.title}</h1>
                <p className="mt-2.5 text-[15px] leading-relaxed text-stone-600">{s.body}</p>
              </div>
              {s.art}
            </section>
          ))}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          <div className="flex gap-1.5">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                aria-label={`${i + 1}번째 소개`}
                onClick={() => go(i)}
                className={`h-2 w-2 rounded-full ${i === index ? "bg-neutral-900" : "bg-stone-300"}`}
              />
            ))}
          </div>
          {last ? (
            <>
              <button onClick={startRegister} className="h-14 w-full rounded-xl bg-emerald-600 text-base font-bold text-white">
                기준 옷 등록하고 시작하기
              </button>
              <button onClick={browse} className="h-11 w-full text-sm text-stone-600">
                먼저 둘러볼게요
              </button>
            </>
          ) : (
            <button onClick={() => go(index + 1)} className="h-14 w-full rounded-xl bg-emerald-600 text-base font-bold text-white">
              다음
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
