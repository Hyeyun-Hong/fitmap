"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import localFont from "next/font/local";
import { hasSeenOnboarding, markSplashSeen } from "@/lib/storage";
import { getAccount } from "@/lib/auth";

/**
 * 세션당 한 번 뜨는 로고 화면(코디 플랫레이). 이미 본 세션이면 layout.tsx 인라인 스크립트가 그리기 전에 숨긴다.
 * 처음 온 사람(로그인·비회원 선택 전)이 홈으로 들어오면 로고 → 온보딩(처음 한 번) → 로그인 순서로 보낸다.
 *
 * 화면: 베이지 판 위에 실제 상품 사진(재킷·줄무늬 티·바지·후드)을 코디처럼 펼쳐 놓고, 줄무늬 티에
 * 기준 옷 윤곽 점선(트레이싱지)과 'MY FIT · 내 기준 옷' 행택을 단다. 위치는 375×740 화면 기준 숫자를
 * 화면 폭(최대 28rem)에 맞춰 늘이고 줄인다(--u). 사진은 수업 시연용 공식 사진(데이터 규칙의 예외)이다.
 * 글꼴 세 개(OFL, src/app/fonts/*-OFL.txt)는 여기 나오는 글자만 남겨 합쳐 6KB다.
 */
const syne = localFont({ src: "../app/fonts/syne-extrabold-fitmap.woff2", weight: "800", display: "block" });
const archivo = localFont({ src: "../app/fonts/archivo-expanded-black-caps.woff2", weight: "900", display: "block" });
const serif = localFont({ src: "../app/fonts/instrument-serif-italic-tag.woff2", style: "italic", display: "block" });

// data/overlay-photos.json의 P212 윤곽(620×598)을 점 28개로 줄인 것. 스플래시에서만 쓰려고 옮겨 둔다(데이터 파일 전체를 불러오지 않기 위해)
const P212_OUTLINE =
  "77,598 36,594 8,578 0,560 26,408 72,215 110,102 134,58 174,28 234,0 289,16 337,14 373,0 463,44 490,68 504,94 578,291 618,505 618,565 584,584 531,590 496,522 484,556 387,572 131,564 118,540 88,591 77,598";

/**
 * 스플래시 사진 네 장과 글꼴이 준비되면(최대 1초) <html data-sp-ready="시각">을 달고 fm-splash-ready를 알린다.
 * 그 전에는 CSS가 모션과 닫힘을 멈춰 둔다(globals.css). 늦게 받은 사진이 모션 중간에 튀어나오지 않게 하려는 것.
 */
const READY_SCRIPT = `(function(){var d=document.documentElement;if(d.dataset.splash==="seen"||d.dataset.spReady)return;var s=document.currentScript&&document.currentScript.parentElement;var imgs=s?s.querySelectorAll("img"):[];var done=false;function go(){if(done)return;done=true;d.dataset.spReady=String(Math.round(performance.now()));window.dispatchEvent(new Event("fm-splash-ready"))}var ps=[];for(var i=0;i<imgs.length;i++){ps.push(imgs[i].decode?imgs[i].decode().catch(function(){}):Promise.resolve())}if(document.fonts&&document.fonts.ready)ps.push(document.fonts.ready);Promise.all(ps).then(go,go);setTimeout(go,1000)})();`;

const u = (n: number) => `calc(var(--u) * ${n})`;
const IMG = "/images/products/";

/** 옷 사진 한 장: 바깥은 자리·기울기, 안쪽은 내려앉는 모션 */
function Piece({ id, x, y, w, r, z, delay, opacity = 1 }: { id: string; x: number; y: number; w: number; r: number; z: number; delay: number; opacity?: number }) {
  return (
    <div className="absolute" style={{ left: u(x), top: `calc(var(--top) + ${u(y)})`, width: u(w), transform: `rotate(${r}deg)`, zIndex: z, opacity }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${IMG}${id}.webp`} alt="" className="fm-sp-drop block w-full" style={{ animationDelay: `${delay}ms` }} decoding="async" fetchPriority="high" />
    </div>
  );
}

export default function Splash() {
  const [gone, setGone] = useState(false);
  const [out, setOut] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // 이미 본 세션이면 CSS가 숨기고 있으니 아무것도 하지 않는다
    if (document.documentElement.dataset.splash === "seen") return;
    markSplashSeen();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    // 닫기: 모션 시작 뒤 2.5초가 지나고, 다음 화면으로 옮겨 다 그려진 뒤에 0.4초 동안 사라진다(느린 폰에서도 빈 화면·홈이 비치지 않게)
    let minDone = false;
    // 홈으로 들어온 경우 다음 화면이 정해질 때까지 닫지 않는다(느린 폰에서 화면이 늦게 깨어나도 홈이 비치지 않게)
    let navDone = pathname !== "/";
    let closing = false;
    const close = () => {
      if (closing || !minDone || !navDone) return;
      closing = true;
      setOut(true);
      later(() => setGone(true), 450);
    };
    // 처음 온 사람은 다음 화면(온보딩·로그인)을 미리 받아 두고, 옷이 다 내려앉은 뒤에 옮긴다.
    // 스플래시는 레이아웃에 있어서 화면이 바뀌어도 그대로 떠 있다(모션 도중에 옮기면 새 화면을 그리느라 모션이 끊긴다)
    const nextReady: Promise<string | null> =
      pathname === "/" ? getAccount().then((a) => (a === null ? (hasSeenOnboarding() ? "/login" : "/onboarding") : null)) : Promise.resolve(null);
    nextReady.then((to) => {
      if (to) return router.prefetch(to);
      navDone = true;
      close();
    });
    // 모션 시작 시각(READY_SCRIPT가 <html data-sp-ready>에 남김)을 기준으로 맞춘다
    const onReady = () => {
      const at = Number(document.documentElement.dataset.spReady) || performance.now();
      const after = (ms: number) => Math.max(0, at + ms - performance.now());
      later(
        () =>
          nextReady.then((to) => {
            if (!to) return;
            router.replace(to);
            // 주소가 바뀌고 새 화면 내용까지 붙으면(로딩 중 빈 화면이 아니면) 한 박자 쉬고 닫기를 허락한다
            const painted = () => {
              const page = document.querySelector("body > div > header")?.parentElement?.lastElementChild;
              return location.pathname !== "/" && !!page && page.tagName !== "HEADER" && page.childElementCount > 0;
            };
            const wait = () => (painted() ? later(() => ((navDone = true), close()), 120) : later(wait, 50));
            wait();
          }),
        after(900),
      );
      later(() => ((minDone = true), close()), after(2500));
    };
    if (document.documentElement.dataset.spReady) onReady();
    else window.addEventListener("fm-splash-ready", onReady, { once: true });
    later(() => ((minDone = true), (navDone = true), close()), 7000); // 혹시 신호를 못 받아도 닫는다
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("fm-splash-ready", onReady);
    };
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <div className={`fm-splash fixed inset-0 z-50 bg-white ${out ? "fm-sp-out" : ""}`} aria-hidden>
      <div className="fm-sp-stage relative mx-auto h-full overflow-hidden">
        {/* 베이지 판 */}
        <div className="fm-sp-fade absolute rounded-[28px] bg-[#F4F1EC]" style={{ left: u(-40), top: `calc(var(--top) + ${u(96)})`, width: u(455), height: u(420), transform: "rotate(-4deg)" }} />
        <Piece id="P219" x={-70} y={360} w={150} r={-12} z={2} delay={0} opacity={0.9} />
        <Piece id="P151" x={150} y={66} w={230} r={10} z={3} delay={90} />
        <Piece id="P238" x={160} y={280} w={150} r={4} z={4} delay={180} />
        {/* 주인공: 줄무늬 티 + 기준 옷 윤곽 점선 */}
        <div className="absolute" style={{ left: u(22), top: `calc(var(--top) + ${u(150)})`, width: u(220), transform: "rotate(-6deg)", zIndex: 5 }}>
          <div className="fm-sp-drop relative" style={{ animationDelay: "270ms" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}P212.webp`} alt="" className="block w-full" decoding="async" fetchPriority="high" />
            <svg className="fm-sp-trace absolute inset-0 overflow-visible" viewBox="0 0 620 598" aria-hidden>
              <polygon
                points={P212_OUTLINE}
                transform="translate(25 -25) translate(310 299) scale(0.94) translate(-310 -299)"
                fill="none"
                stroke="#5B3DF5"
                strokeWidth={6}
                strokeDasharray="17 12"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
        {/* 행택: MY FIT · 내 기준 옷 */}
        <div className="absolute" style={{ left: u(26), top: `calc(var(--top) + ${u(92)})`, width: u(86), height: u(118), transform: "rotate(-10deg)", zIndex: 20 }}>
          <div className="fm-sp-tag relative h-full w-full">
            <svg className="absolute left-0 top-0 h-full w-full overflow-visible" viewBox="0 0 86 118" aria-hidden>
              <path d="M43 -34 C 30 -22, 55 -12, 43 12" fill="none" stroke="#111" strokeWidth={1.4} />
              <path d="M22 0 H64 L86 20 V110 Q86 118 78 118 H8 Q0 118 0 110 V20 Z" fill="#111" />
              <circle cx={43} cy={16} r={5.2} fill="#fff" stroke="#111" strokeWidth={1.2} />
            </svg>
            <p className={`${archivo.className} absolute inset-x-0 text-center leading-none tracking-[0.02em] text-[#C8F135]`} style={{ top: u(34), fontSize: u(17) }}>
              MY
              <br />
              FIT
            </p>
            <p className="absolute inset-x-0 text-center font-bold text-white" style={{ top: u(76), fontSize: u(10.5) }}>
              내 기준 옷
            </p>
            <span className="absolute bg-white/35" style={{ left: u(12), right: u(12), top: u(96), height: 1 }} />
            <p className={`${serif.className} absolute inset-x-0 text-center text-white`} style={{ top: u(99), fontSize: u(11) }}>
              fits me well
            </p>
          </div>
        </div>
        {/* 아래 로고·문구 */}
        <div className="absolute inset-x-0 bottom-0 z-[25] bg-gradient-to-t from-white from-55% to-transparent" style={{ height: u(200) }} />
        <div className="fm-sp-word absolute z-30" style={{ left: u(24), bottom: u(78) }}>
          <p className={`${syne.className} leading-[0.95] tracking-[-0.01em] text-[#111]`} style={{ fontSize: u(44) }}>
            FIT<span className="text-[#5B3DF5]">/</span>MAP
          </p>
        </div>
        <p className="fm-sp-word absolute z-30 font-bold text-[#111]" style={{ left: u(26), bottom: u(48), fontSize: u(15), animationDelay: "420ms" }}>
          잘 맞던 옷 한 벌로, 다음 옷의 핏까지.
        </p>
        <div className="fm-sp-grain pointer-events-none absolute inset-0 z-40" />
        {/* 사진·글꼴 준비 신호: 자바스크립트 번들이 늦게 와도(느린 폰·네트워크) HTML을 읽는 즉시 실행된다 */}
        <script dangerouslySetInnerHTML={{ __html: READY_SCRIPT }} />
      </div>
    </div>
  );
}
