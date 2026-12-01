/** FIT MAP 로고: 실선 옷(상품) 위에 점선 옷(내 기준 옷)을 겹친 트레이싱지 모양 */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const shirt = "M14 9 L20 6 Q24 9 28 6 L34 9 L40 16 L35 20 L33 18 L33 40 L15 40 L15 18 L13 20 L8 16 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden>
      <rect width="48" height="48" rx="12" fill="#111" />
      <path d={shirt} transform="translate(-2 -1)" fill="#fff" />
      <path
        d={shirt}
        transform="translate(3 2.5)"
        fill="none"
        stroke="#34d399"
        strokeWidth="1.6"
        strokeDasharray="3 2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 40, withWord = true, className = "" }: { size?: number; withWord?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      {withWord ? <span className="font-black tracking-widest" style={{ fontSize: size * 0.48 }}>FIT MAP</span> : null}
    </span>
  );
}
