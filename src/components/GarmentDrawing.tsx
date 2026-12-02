/**
 * 실사 느낌 옷 도식(테크니컬 플랫). 숫자는 전부 cm 단위 실측에서 바로 그린다.
 * 좌표: 가운데 x=0, 위쪽(목 옆 어깨점·허리 윗선) y=0, 아래로 갈수록 y 증가.
 * 여기서는 그림 좌표만 만들고, 차이·유사도 계산은 하지 않는다(계산은 fit.ts).
 */
import type { Basis, Part, SubCategory } from "@/types/fitmap";

export type Dims = Partial<Record<Part, number>>;
type Pt = [number, number];
type Node = { p: Pt; c?: Pt };

const f = (p: Pt) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const mir = (p: Pt): Pt => [-p[0], p[1]];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 오른쪽 절반만 정의하면 왼쪽을 대칭으로 이어 닫힌 윤곽을 만든다. 첫 점과 끝 점은 x=0 위에 있어야 한다. */
function sym(nodes: Node[]): string {
  let d = `M${f(nodes[0].p)}`;
  for (let i = 1; i < nodes.length; i++) {
    const { p, c } = nodes[i];
    d += c ? ` Q${f(c)} ${f(p)}` : ` L${f(p)}`;
  }
  for (let i = nodes.length - 1; i >= 1; i--) {
    const to = mir(nodes[i - 1].p);
    const c = nodes[i].c;
    d += c ? ` Q${f(mir(c))} ${f(to)}` : ` L${f(to)}`;
  }
  return d + " Z";
}

// ---------- 색 (옷 종류 예시 색) ----------
export const PALETTE: Record<SubCategory, { fill: string; line: string; stitch: string }> = {
  tshirt: { fill: "#f3f3f1", line: "#8f8f8a", stitch: "#a9a9a4" },
  shirt: { fill: "#e2eaf5", line: "#7f96b8", stitch: "#93a7c4" },
  knit: { fill: "#e7ddcb", line: "#9d8e73", stitch: "#b3a68e" },
  sweat: { fill: "#d5d6d8", line: "#85888d", stitch: "#9a9da2" },
  outer: { fill: "#7c7f69", line: "#4f5244", stitch: "#a3a68f" },
  denim: { fill: "#46679a", line: "#2c4570", stitch: "#d8a447" },
  slacks: { fill: "#55565c", line: "#2f3035", stitch: "#77787e" },
  cotton: { fill: "#cfbd96", line: "#93825c", stitch: "#a8966c" },
  jogger: { fill: "#5b5e64", line: "#393b40", stitch: "#7a7d83" },
  etc: { fill: "#bdb3a1", line: "#857b6a", stitch: "#9b917f" },
};

// ---------- 상의 ----------
/** sleeveDeg: 소매 방향(어깨에서 아래로 기운 각도). 주면 그 각도로, 없으면 소매 길이에 맞춰 그린다(사진과 자세를 맞출 때 씀) */
export function topGeo(d: Dims, sub: SubCategory, sleeveDeg?: number) {
  const S = d.shoulder!, C = d.chest!, L = d.length!, SL = d.sleeve!;
  const shirt = sub === "shirt";
  const n = clamp(S * 0.17, 6.5, 9.5); // 목 너비의 절반
  const nd = shirt ? 3 : 6.5; // 앞 목 파임
  const P: Pt = [S / 2, 3.2]; // 어깨 끝점
  const ah = Math.max(P[1] + 14, 2 + C * 0.42); // 겨드랑이 높이
  const deg = sleeveDeg ?? (SL >= 45 ? 56 : SL <= 30 ? 28 : 28 + ((SL - 30) / 15) * 28); // 긴소매일수록 아래로
  const r = (deg * Math.PI) / 180;
  const dir: Pt = [Math.cos(r), Math.sin(r)];
  const nor: Pt = [-Math.sin(r), Math.cos(r)];
  const cuffW = SL >= 40 ? Math.max(8.5, C * 0.17) : Math.max(13, C * 0.3);
  const E = add(P, dir, SL); // 소매 끝 위쪽
  const F = add(E, nor, cuffW); // 소매 끝 아래쪽
  const A: Pt = [C / 2, ah];
  const hemSide = shirt ? L - 4 : L;
  const hemMid = shirt ? L + 1 : L;
  const nodes: Node[] = [
    { p: [0, nd] },
    { p: [n, 0], c: [n * 0.62, nd] },
    { p: P },
    { p: E },
    { p: F },
    { p: A, c: [A[0] + (F[0] - A[0]) * 0.35, A[1] + (F[1] - A[1]) * 0.25] },
    { p: [C / 2 * 0.985, hemSide], c: [C / 2 + 0.8, (ah + hemSide) / 2] },
    shirt ? { p: [0, hemMid], c: [C / 2 * 0.45, hemMid + 0.4] } : { p: [0, hemMid] },
  ];
  return {
    outline: sym(nodes),
    S, C, L, SL, n, nd, P, E, F, A, ah, dir, nor, cuffW, hemSide, hemMid,
    minY: -1,
    maxX: Math.max(F[0], E[0], C / 2),
    maxY: Math.max(hemMid + 1, F[1]),
  };
}
export type TopGeo = ReturnType<typeof topGeo>;

export function TopDetails({ g, sub, ink }: { g: TopGeo; sub: SubCategory; ink?: string }) {
  // ink: 선 그림으로만 그릴 때(트레이싱지 위 기준 옷 디테일) 쓰는 한 가지 색
  const col = ink ? { fill: "none", line: ink, stitch: ink } : PALETTE[sub];
  const rib = sub === "sweat" || sub === "knit";
  const shirt = sub === "shirt";
  const st = { stroke: col.stitch, strokeWidth: 0.35, strokeDasharray: "1 0.8", fill: "none" } as const;
  const line = { stroke: col.line, strokeWidth: 0.45, fill: "none" } as const;
  const { n, nd, E, F, dir, C, hemSide, A } = g;
  const cuff = rib ? 4.5 : shirt ? 6 : 2.2;
  const E2 = add(E, dir, -cuff);
  const F2 = add(F, dir, -cuff);
  const btn = add(add(E, [F[0] - E[0], F[1] - E[1]], 0.5), dir, -cuff / 2); // 셔츠 소매 단추
  const sleeves = [1, -1].map((s) => {
    const m = (p: Pt): Pt => [p[0] * s, p[1]];
    return (
      <g key={s}>
        {/* 소매 끝 단 */}
        {rib || shirt ? (
          <path d={`M${f(m(E))} L${f(m(F))} L${f(m(F2))} L${f(m(E2))} Z`} fill={col.fill} stroke={col.line} strokeWidth={0.45} />
        ) : (
          <path d={`M${f(m(E2))} L${f(m(F2))}`} {...st} />
        )}
        {rib
          ? [0.2, 0.4, 0.6, 0.8].map((t) => (
              <path key={t} d={`M${f(m(add(E, [F[0] - E[0], F[1] - E[1]], t)))} L${f(m(add(E2, [F2[0] - E2[0], F2[1] - E2[1]], t)))}`} stroke={col.stitch} strokeWidth={0.3} />
            ))
          : null}
        {shirt ? <circle cx={m(btn)[0]} cy={btn[1]} r={0.7} fill="#fff" stroke={col.line} strokeWidth={0.3} /> : null}
        {/* 겨드랑이 주름 */}
        <path d={`M${f(m([A[0] - 1, A[1] + 1]))} Q${f(m([A[0] - 4, A[1] + 4]))} ${f(m([A[0] - 5, A[1] + 9]))}`} stroke={col.line} strokeOpacity={0.25} strokeWidth={0.4} fill="none" />
      </g>
    );
  });

  return (
    <g>
      {sleeves}
      {shirt ? (
        <g>
          {/* 칼라 */}
          {[1, -1].map((s) => (
            <path
              key={s}
              d={`M${f([0, nd + 1])} L${f([s * n * 0.5, nd + 8])} L${f([s * (n + 1.4), 1.6])} Q${f([s * n * 0.55, -1.8])} ${f([0, -0.6])} Z`}
              fill={col.fill}
              stroke={col.line}
              strokeWidth={0.45}
              strokeLinejoin="round"
            />
          ))}
          {/* 앞여밈과 단추 */}
          <path d={`M-1.6,${nd + 2} V${hemSide + 0.5} M1.6,${nd + 2} V${hemSide + 0.5}`} {...line} strokeOpacity={0.6} />
          {Array.from({ length: Math.max(3, Math.floor((hemSide - nd - 6) / 9)) }, (_, i) => (
            <circle key={i} cx={0} cy={nd + 5 + i * 9} r={0.75} fill="#fff" stroke={col.line} strokeWidth={0.3} />
          ))}
          {/* 가슴 주머니 */}
          <path d={`M${C * 0.1},${A[1] - 2} h11 v11 l-5.5,2 l-5.5,-2 Z`} fill="none" stroke={col.line} strokeWidth={0.4} strokeOpacity={0.7} />
          <path d={`M${C * 0.1 + 0.8},${A[1] - 1.2} h9.4`} {...st} />
        </g>
      ) : (
        <g>
          {/* 목 안쪽(뒷판)과 목 립 */}
          <path d={`M${-n},0 Q0,2.2 ${n},0 Q${n * 0.62},${nd} 0,${nd} Q${-n * 0.62},${nd} ${-n},0 Z`} fill={col.line} fillOpacity={0.28} />
          <path d={`M${-n - 1.1},0.4 Q${-n * 0.62},${nd + 2} 0,${nd + 2} Q${n * 0.62},${nd + 2} ${n + 1.1},0.4`} {...st} />
        </g>
      )}
      {/* 밑단 */}
      {rib ? (
        <g>
          <path d={`M${-C / 2 * 0.985},${hemSide - 5} H${C / 2 * 0.985}`} stroke={col.line} strokeWidth={0.45} />
          {Array.from({ length: Math.floor(C / 2.2) }, (_, i) => -C / 2 + 1.2 + i * 2.2).map((x) => (
            <path key={x} d={`M${x},${hemSide - 4.6} V${hemSide - 0.4}`} stroke={col.stitch} strokeWidth={0.28} />
          ))}
        </g>
      ) : shirt ? null : (
        <path d={`M${-C / 2 * 0.98},${hemSide - 2.2} H${C / 2 * 0.98}`} {...st} />
      )}
    </g>
  );
}

// ---------- 하의 ----------
export function bottomGeo(d: Dims, lengthBasis: Basis) {
  const W = d.waist!, T = d.thigh!, R = d.rise!, H = d.hem!;
  const L = lengthBasis === "inseam" ? R + d.length! : d.length!;
  const c = T / 2; // 한쪽 다리의 가운데
  const Tx = T * 0.96; // 가랑이 높이의 바깥선
  const hipY = R * 0.55;
  const hipX = W / 2 + (Tx - W / 2) * 0.8;
  const inner = Math.max(c - H / 2, 1);
  const nodes: Node[] = [
    { p: [0, 0] },
    { p: [W / 2, 0] },
    { p: [hipX, hipY], c: [W / 2 + (hipX - W / 2) * 0.35, hipY * 0.55] }, // sideX와 같은 제어점
    { p: [Tx, R + 2], c: [hipX + (Tx - hipX) * 0.9, (hipY + R) / 2 + 1] },
    { p: [c + H / 2, L], c: [(Tx + c + H / 2) / 2 + 0.5, (R + L) / 2] },
    { p: [inner, L] },
    { p: [1.4, R + 3.5] },
    { p: [0, R + 1], c: [0.3, R + 2.6] },
  ];
  /** 허리~엉덩이 구간의 바깥선 x (주머니·허리밴드 위치용). 윤곽과 같은 2차 곡선을 그대로 따라간다. */
  const cx = W / 2 + (hipX - W / 2) * 0.35;
  const cy = hipY * 0.55;
  const sideX = (y: number) => {
    if (y >= hipY) return hipX + (Tx - hipX) * Math.min(1, (y - hipY) / (R + 2 - hipY));
    const a = hipY - 2 * cy;
    const t = Math.abs(a) < 1e-6 ? y / (2 * cy) : (-2 * cy + Math.sqrt(4 * cy * cy + 4 * a * y)) / (2 * a);
    return (1 - t) * (1 - t) * (W / 2) + 2 * (1 - t) * t * cx + t * t * hipX;
  };
  return { outline: sym(nodes), W, T, R, H, L, c, Tx, hipX, hipY, inner, sideX, minY: -2, maxX: Math.max(Tx, hipX, c + H / 2), maxY: L };
}
export type BottomGeo = ReturnType<typeof bottomGeo>;

export function BottomDetails({ g, sub, ink }: { g: BottomGeo; sub: SubCategory; ink?: string }) {
  const col = ink ? { fill: "none", line: ink, stitch: ink } : PALETTE[sub];
  const denim = sub === "denim";
  const slacks = sub === "slacks";
  const jogger = sub === "jogger";
  const { W, R, L, c, H, inner, sideX } = g;
  const band = 4.2;
  const st = { stroke: col.stitch, strokeWidth: denim ? 0.45 : 0.35, strokeDasharray: "1 0.8", fill: "none" } as const;
  const bx = sideX(band);
  return (
    <g>
      {/* 허리밴드 */}
      <path d={`M${-W / 2},0 L${W / 2},0 L${bx},${band} L${-bx},${band} Z`} fill={col.line} fillOpacity={0.18} stroke={col.line} strokeWidth={0.45} />
      {jogger ? (
        <g>
          {Array.from({ length: Math.floor(W / 1.6) }, (_, i) => -W / 2 + 0.8 + i * 1.6).map((x) => (
            <path key={x} d={`M${x},0.4 V${band - 0.4}`} stroke={col.line} strokeOpacity={0.35} strokeWidth={0.3} />
          ))}
          <path d={`M-1.6,${band} q-0.6,4 -1.4,7.5 M1.6,${band} q0.6,4 1.4,7.5`} stroke="#eee" strokeWidth={0.6} fill="none" />
        </g>
      ) : (
        <g>
          {/* 벨트 고리와 단추 */}
          {[-0.42, -0.2, 0.2, 0.42].map((t) => (
            <rect key={t} x={t * W - 0.6} y={-0.7} width={1.2} height={band + 1.6} rx={0.3} fill={col.fill} stroke={col.line} strokeWidth={0.35} />
          ))}
          <circle cx={0} cy={band / 2} r={0.95} fill={denim ? "#c9a24a" : "#2b2b2b"} stroke={col.line} strokeWidth={0.3} />
          {/* 지퍼 앞섶(J 스티치) */}
          <path d={`M0,${band} V${R * 0.82}`} stroke={col.line} strokeWidth={0.4} />
          <path d={`M3,${band} V${R * 0.6} Q3,${R * 0.8} 0,${R * 0.84}`} {...st} />
        </g>
      )}
      {/* 앞주머니 */}
      {[1, -1].map((s) => {
        const yEnd = slacks || sub === "cotton" ? R * 0.62 : R * 0.48;
        const x0 = slacks || sub === "cotton" ? W * 0.3 : W * 0.24;
        const x1 = sideX(yEnd);
        const d = denim || jogger || sub === "etc"
          ? `M${s * x0},${band} Q${s * (x0 + 1)},${yEnd * 0.95} ${s * x1},${yEnd}`
          : `M${s * x0},${band} L${s * x1},${yEnd}`;
        return (
          <g key={s}>
            <path d={d} stroke={col.line} strokeWidth={0.45} fill="none" />
            {denim ? <path d={d} {...st} transform={`translate(${s * -0.9},0.6)`} /> : null}
            {denim ? <circle cx={s * x1 - s * 0.6} cy={yEnd - 0.4} r={0.45} fill="#c9a24a" /> : null}
          </g>
        );
      })}
      {/* 동전 주머니(데님) */}
      {denim ? <path d={`M${-W * 0.36},${band + 1} h6 v5 h-6 Z`} {...st} /> : null}
      {/* 다리 주름·워싱·밑단 */}
      {[1, -1].map((s) => (
        <g key={s}>
          {slacks ? <path d={`M${s * c},${R + 6} L${s * (inner + H / 2)},${L - 1}`} stroke="#fff" strokeOpacity={0.25} strokeWidth={0.5} /> : null}
          {denim ? (
            <g stroke="#fff" strokeOpacity={0.3} strokeWidth={0.5} fill="none">
              <path d={`M${s * 2.2},${R + 3} q${s * 3},1 ${s * 6},0.2 M${s * 2.4},${R + 5.5} q${s * 3},1 ${s * 5.5},0.4`} />
            </g>
          ) : null}
          {jogger ? (
            <path d={`M${s * inner},${L - 5} L${s * (c + H / 2)},${L - 5}`} stroke={col.line} strokeWidth={0.45} />
          ) : (
            <path d={`M${s * (inner + 0.2)},${L - 2} L${s * (c + H / 2 - 0.2)},${L - 2}`} {...st} />
          )}
        </g>
      ))}
    </g>
  );
}

/** 옷감 결 무늬(데님 능직, 니트 골) */
export function FabricPattern({ id, sub }: { id: string; sub: SubCategory }) {
  if (sub === "denim")
    return (
      <pattern id={id} width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <line x1="0" y1="0" x2="0" y2="1.6" stroke="#fff" strokeOpacity="0.09" strokeWidth="0.5" />
      </pattern>
    );
  if (sub === "knit" || sub === "sweat")
    return (
      <pattern id={id} width="1.4" height="1.4" patternUnits="userSpaceOnUse">
        <line x1="0.7" y1="0" x2="0.7" y2="1.4" stroke="#000" strokeOpacity="0.05" strokeWidth="0.45" />
      </pattern>
    );
  return (
    <pattern id={id} width="2" height="2" patternUnits="userSpaceOnUse">
      <rect width="2" height="2" fill="none" />
    </pattern>
  );
}
