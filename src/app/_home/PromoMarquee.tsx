// 홈 프로모션 '흐르는 띠 배너'. 카드 목록을 두 번 이어 붙이고 트랙을 -50%만큼 옮기는 CSS 애니메이션으로 끊김 없이 돈다.
// 발표용 예시 문구다. 실제 브랜드 이름은 넣지 않고, 제휴가 확정되면 PROMOS만 바꾼다. 애니메이션은 globals.css의 fm-marquee.

type Promo = {
  /** 행사 종류 */
  kind: string;
  /** 영문 캠페인명 */
  campaign: string;
  title: string;
  sub: string;
  /** 오른쪽 패널: 작은 말 · 큰 숫자 · 단위 */
  lead: string;
  value: string;
  unit: string;
  badge: string;
  colors: {
    bg: string;
    fg: string;
    sub: string;
    accent: string;
    panel: string;
    panelFg: string;
  };
};

const PROMOS: Promo[] = [
  {
    kind: "신규 회원",
    campaign: "WELCOME EVENT",
    title: "첫 기준 옷 등록하면",
    sub: "프리미엄 요금제 쿠폰 즉시 지급",
    lead: "프리미엄",
    value: "10",
    unit: "%",
    badge: "EVENT",
    colors: { bg: "#111111", fg: "#FFFFFF", sub: "#9A9A9A", accent: "#C6F432", panel: "#C6F432", panelFg: "#111111" },
  },
  {
    kind: "기준 옷 등록",
    campaign: "PANTS FIT EVENT",
    title: "기준 바지 등록하면",
    sub: "핏 비교 횟수 추가 제공",
    lead: "핏 비교",
    value: "+2",
    unit: "회",
    badge: "BONUS",
    colors: { bg: "#23406E", fg: "#FFFFFF", sub: "#B9C8E0", accent: "#FFD54A", panel: "#1A3156", panelFg: "#FFD54A" },
  },
  {
    kind: "제휴 기획전",
    campaign: "WINTER OUTER FIT WEEK",
    title: "핏 90% 이상 아우터",
    sub: "12.08 – 12.21",
    lead: "최대",
    value: "30",
    unit: "%",
    badge: "D-14",
    colors: { bg: "#0F1B2D", fg: "#FFFFFF", sub: "#9FB3C8", accent: "#7FD1FF", panel: "#18294A", panelFg: "#FFFFFF" },
  },
];

function PromoCard({ p }: { p: Promo }) {
  const c = p.colors;
  return (
    <li
      className="relative mr-3 flex h-[112px] w-[288px] shrink-0 overflow-hidden rounded-2xl"
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between px-4 py-3.5">
        <div>
          <p className="text-[11px] font-bold" style={{ color: c.sub }}>
            {p.kind}
          </p>
          <p className="text-[11px] font-semibold tracking-wider" style={{ color: c.accent }}>
            {p.campaign}
          </p>
        </div>
        <div>
          <p className="whitespace-nowrap text-[15px] font-bold">{p.title}</p>
          <p className="whitespace-nowrap text-[11px]" style={{ color: c.sub }}>
            {p.sub}
          </p>
        </div>
      </div>
      <div
        className="flex w-[104px] shrink-0 flex-col items-center justify-center"
        style={{ backgroundColor: c.panel, color: c.panelFg }}
      >
        <span className="text-[11px] font-semibold">{p.lead}</span>
        <span className="text-[36px] font-black leading-none tracking-tighter">
          {p.value}
          <span className="text-base">{p.unit}</span>
        </span>
      </div>
      <span
        className="absolute right-2 top-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
        style={{ backgroundColor: c.panelFg, color: c.panel }}
      >
        {p.badge}
      </span>
    </li>
  );
}

export default function PromoMarquee() {
  return (
    <div className="fm-marquee -mx-5 overflow-hidden px-5">
      <div className="fm-marquee-track flex w-max">
        <ul className="flex">
          {PROMOS.map((p) => (
            <PromoCard key={p.campaign} p={p} />
          ))}
        </ul>
        {/* 끊김 없이 이어지도록 같은 목록을 한 번 더. 화면 낭독기에는 한 번만 읽힌다 */}
        <ul className="flex" aria-hidden>
          {PROMOS.map((p) => (
            <PromoCard key={p.campaign} p={p} />
          ))}
        </ul>
      </div>
    </div>
  );
}
