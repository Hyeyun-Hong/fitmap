"use client";
import { useEffect, useRef } from "react";
import { LogoMark } from "@/components/Logo";

// 발표용 예시 프로모션. Deokjin Kim은 팀이 만든 가상 브랜드. 실제 제휴 확정 시 교체
const SHIRT = "M14 9 L20 6 Q24 9 28 6 L34 9 L40 16 L35 20 L33 18 L33 40 L15 40 L15 18 L13 20 L8 16 Z";
const PANTS = "M15 6 L33 6 L36 42 L27 42 L24 18 L21 42 L12 42 Z";
const OUTER = "M16 7 L21 5 L24 9 L27 5 L32 7 L40 13 L41 38 L35 38 L34 24 L34 42 L14 42 L14 24 L13 38 L7 38 L8 13 Z";

type Promo = { eyebrow: string; title: string; sub: string; note: string; big: string; unit: string; icon: string; badge?: string };

const PROMOS: Promo[] = [
  { eyebrow: "WELCOME EVENT", title: "첫 기준 옷 등록하고", sub: "프리미엄 쿠폰 받기", note: "프리미엄", big: "10", unit: "%", icon: SHIRT },
  { eyebrow: "PANTS FIT EVENT", title: "기준 바지 등록하면", sub: "핏 비교 기회 추가 제공", note: "핏 비교", big: "+2", unit: "회", icon: PANTS },
  { eyebrow: "WINTER OUTER FIT WEEK", title: "핏 90% 이상 아우터", sub: "12.08 – 12.21", note: "최대", big: "30", unit: "%", icon: OUTER, badge: "D-14" },
];

const AD = { brand: "Deokjin Kim", sub: "전 상품 블랙프라이데이 · ~ 12.18", note: "최대", big: "70", unit: "%" };

/** 로고와 같은 트레이싱지 모양: 실선 옷(상품) 위에 점선 옷(기준 옷) */
function TraceIcon({ d, fill = "#171717", stroke = "#10b981", size = 38 }: { d: string; fill?: string; stroke?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path d={d} transform="translate(-2 -1)" fill={fill} />
      <path d={d} transform="translate(3 2.5)" fill="none" stroke={stroke} strokeWidth="1.6" strokeDasharray="3 2.2" strokeLinejoin="round" />
    </svg>
  );
}

const SEG = "flex h-24 shrink-0 items-center gap-3.5 border-r border-neutral-100 px-5";

function Strip({ hidden }: { hidden?: boolean }) {
  return (
    <ul className="flex shrink-0" aria-hidden={hidden || undefined}>
      {/* 1. 브랜드 광고: Deokjin Kim 블랙프라이데이
          처음 열었을 때 '70%'가 띠 오른쪽 흐림 영역에 걸리지 않도록 다른 칸보다 여백·아이콘을 조금 줄였다 */}
      <li className="flex h-24 shrink-0 items-center gap-2.5 bg-[#0a0a0a] pl-5 pr-4 text-white">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold tracking-[0.08em]">BLACK FRIDAY</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-emerald-950">
              <span className="fm-blink size-[5px] rounded-full bg-emerald-950" />
              진행 중
            </span>
            <span className="rounded border border-neutral-700 px-1 text-[10px] text-neutral-500">AD</span>
          </div>
          <p className="mt-1.5 whitespace-nowrap font-serif text-base font-semibold tracking-wide">{AD.brand}</p>
          <p className="mt-0.5 whitespace-nowrap text-xs text-neutral-400">{AD.sub}</p>
        </div>
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900">
          <TraceIcon d={OUTER} fill="#fafafa" stroke="#34d399" size={32} />
        </div>
        <div className="shrink-0 border-l border-neutral-800 pl-2.5">
          <p className="text-[11px] text-neutral-400">{AD.note}</p>
          <p className="text-[28px] font-black leading-tight tracking-tighter">
            {AD.big}
            <span className="ml-px text-sm text-emerald-400">{AD.unit}</span>
          </p>
        </div>
      </li>

      {/* 2~4. FIT MAP 자체 이벤트 */}
      {PROMOS.map((p) => (
        <li key={p.eyebrow} className={SEG}>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-[5px] rounded-full bg-emerald-500" />
              <span className="text-[11px] font-semibold tracking-[0.12em] text-emerald-700">{p.eyebrow}</span>
              {p.badge ? (
                <span className="rounded-full bg-neutral-900 px-1.5 text-[10px] font-bold text-white">{p.badge}</span>
              ) : null}
            </div>
            <p className="mt-1.5 whitespace-nowrap text-[15px] font-bold">{p.title}</p>
            <p className="mt-0.5 whitespace-nowrap text-xs text-neutral-500">{p.sub}</p>
          </div>
          <div className="flex size-[52px] shrink-0 items-center justify-center rounded-xl bg-neutral-50">
            <TraceIcon d={p.icon} />
          </div>
          <div className="shrink-0 border-l border-neutral-100 pl-3">
            <p className="text-[11px] text-neutral-500">{p.note}</p>
            <p className="text-[28px] font-black leading-tight tracking-tighter">
              {p.big}
              <span className="ml-px text-sm text-emerald-600">{p.unit}</span>
            </p>
          </div>
        </li>
      ))}

      {/* 5. FIT MAP 로고 (루프 이음새 역할) */}
      <li className={SEG}>
        <LogoMark size={34} />
        <div>
          <p className="text-[15px] font-black tracking-[0.24em]">FIT MAP</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">내가 만족한 옷으로 찾는 핏</p>
        </div>
      </li>
    </ul>
  );
}

const SPEED_SEC = 36; // 띠 하나가 한 바퀴 도는 시간(초)
const START_DELAY = 1000; // 화면에 보인 뒤 맨 앞 칸에 멈춰 있는 시간(ms)
const RESUME_DELAY = 1500; // 손으로 넘긴 뒤 자동으로 다시 흐르기까지(ms)

/**
 * 흐르는 띠 + 손으로 좌우 넘기기.
 * 가로 스크롤 영역의 scrollLeft를 매 프레임 조금씩 늘려 자동으로 흐르게 하고, 손으로 끌면 그대로 스크롤된다.
 * 같은 띠 3개를 이어 붙이고 가운데 띠에서 시작한다. 위치가 띠 반 개 이상 벗어나면 띠 하나 길이만큼 되돌려
 * 양쪽으로 끝없이 이어진다(내용이 같아서 화면에서는 티가 나지 않는다).
 */
export default function PromoMarquee() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const strip = el?.querySelector("ul");
    if (!el || !strip) return;

    const width = () => strip.getBoundingClientRect().width; // 띠 하나 길이
    let pos = width(); // 가운데 띠의 시작 = 첫 칸(블프)
    el.scrollLeft = pos;

    let startAt = Infinity; // 화면에 보이면 '지금 + 1초'로 정해진다
    let userUntil = 0; // 이 시각까지는 손으로 만진 것으로 보고 자동 흐름을 쉰다
    let touching = false;
    let hovering = false;
    let lastSet = pos;
    let prev = performance.now();
    let raf = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 띠 반 개 이상 벗어나면 띠 하나 길이만큼 되돌린다
    const wrap = () => {
      const w = width();
      if (pos < w / 2) pos += w;
      else if (pos > (w * 3) / 2) pos -= w;
      else return;
      el.scrollLeft = pos;
      lastSet = pos;
    };

    const tick = (now: number) => {
      const dt = Math.min(now - prev, 100);
      prev = now;
      if (!reduce && !touching && !hovering && now >= startAt && now >= userUntil) {
        pos += (width() / (SPEED_SEC * 1000)) * dt;
        el.scrollLeft = pos;
        lastSet = pos;
        wrap();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // 손으로 넘긴 스크롤(관성 포함)은 위치를 따라가고, 잠시 자동 흐름을 쉰다
    const onScroll = () => {
      const x = el.scrollLeft;
      if (Math.abs(x - lastSet) > 1) {
        pos = x;
        userUntil = performance.now() + RESUME_DELAY;
        if (!touching) wrap();
      }
    };
    const onTouchStart = () => {
      touching = true;
      userUntil = performance.now() + RESUME_DELAY;
    };
    const onTouchEnd = () => {
      touching = false;
      userUntil = performance.now() + RESUME_DELAY;
      pos = el.scrollLeft;
      wrap();
    };
    // 마우스를 올리면 멈춤(PC). 휴대폰 탭은 가짜 마우스 이벤트가 남을 수 있어 마우스일 때만 본다
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovering = true;
    };
    const onLeave = () => (hovering = false);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);

    // 화면에 절반 이상 보이면 1초 뒤 흐르기 시작
    let io: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "undefined") startAt = performance.now() + START_DELAY;
    else {
      io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          startAt = performance.now() + START_DELAY;
          io?.disconnect();
        },
        { threshold: 0.5 },
      );
      io.observe(el);
    }

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="fm-marquee overflow-x-auto overscroll-x-contain rounded-2xl border border-neutral-200 bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex w-max">
        <Strip hidden />
        <Strip />
        <Strip hidden />
      </div>
    </div>
  );
}
