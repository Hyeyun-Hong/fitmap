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

export default function PromoMarquee() {
  // 띠가 화면에 절반 이상 보일 때 data-inview를 붙여 흐르기 시작한다(globals.css).
  // 시작 뒤 2초(animation-delay)는 맨 앞 칸에 멈춰 있어서 처음 칸을 읽을 수 있다.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.dataset.inview = "";
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.inview = "";
        io.disconnect(); // 한 번 시작하면 계속 흐른다
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="fm-marquee overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="fm-marquee-track flex w-max">
        <Strip />
        <Strip hidden />
      </div>
    </div>
  );
}
