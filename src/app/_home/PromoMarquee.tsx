import { LogoMark } from "@/components/Logo";

// 발표용 예시 프로모션. 실제 제휴 확정 시 PROMOS 교체
const SHIRT = "M14 9 L20 6 Q24 9 28 6 L34 9 L40 16 L35 20 L33 18 L33 40 L15 40 L15 18 L13 20 L8 16 Z";
const PANTS = "M15 6 L33 6 L36 42 L27 42 L24 18 L21 42 L12 42 Z";
const OUTER = "M16 7 L21 5 L24 9 L27 5 L32 7 L40 13 L41 38 L35 38 L34 24 L34 42 L14 42 L14 24 L13 38 L7 38 L8 13 Z";

type Promo = { eyebrow: string; title: string; sub: string; note: string; big: string; unit: string; icon: string; badge?: string };

const PROMOS: Promo[] = [
  { eyebrow: "WELCOME EVENT", title: "첫 기준 옷 등록하고", sub: "프리미엄 쿠폰 받기", note: "프리미엄", big: "10", unit: "%", icon: SHIRT },
  { eyebrow: "PANTS FIT EVENT", title: "기준 바지 등록하면", sub: "핏 비교 기회 추가 제공", note: "핏 비교", big: "+2", unit: "회", icon: PANTS },
  { eyebrow: "WINTER OUTER FIT WEEK", title: "핏 90% 이상 아우터", sub: "12.08 – 12.21", note: "최대", big: "30", unit: "%", icon: OUTER, badge: "D-14" },
];

/** 로고와 같은 트레이싱지 모양: 실선 옷(상품) 위에 점선 옷(기준 옷) */
function TraceIcon({ d }: { d: string }) {
  return (
    <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden>
      <path d={d} transform="translate(-2 -1)" fill="#171717" />
      <path d={d} transform="translate(3 2.5)" fill="none" stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 2.2" strokeLinejoin="round" />
    </svg>
  );
}

const SEG = "flex h-24 shrink-0 items-center gap-3.5 border-r border-neutral-100 px-5";

function Strip({ hidden }: { hidden?: boolean }) {
  return (
    <ul className="flex shrink-0" aria-hidden={hidden || undefined}>
      <li className={SEG}>
        <LogoMark size={34} />
        <div>
          <p className="text-[15px] font-black tracking-[0.24em]">FIT MAP</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">내가 만족한 옷으로 찾는 핏</p>
        </div>
      </li>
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
    </ul>
  );
}

export default function PromoMarquee() {
  return (
    <div className="fm-marquee overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="fm-marquee-track flex w-max">
        <Strip />
        <Strip hidden />
      </div>
    </div>
  );
}
