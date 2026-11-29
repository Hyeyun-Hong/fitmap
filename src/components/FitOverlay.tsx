"use client";
import { useId, useState } from "react";
import type { Basis, Category, Part, PartDiff, SubCategory } from "@/types/fitmap";
import { eunNeun } from "@/lib/prompts";
import { BottomDetails, bottomGeo, FabricPattern, PALETTE, TopDetails, topGeo, type BottomGeo, type Dims, type TopGeo } from "./GarmentDrawing";

/**
 * 트레이싱지 겹쳐 보기: 상품을 실사 느낌 도식으로 그리고, 그 위에 기준 옷 윤곽을 반투명 트레이싱지처럼 겹친다.
 * 부위별 차이(+/−cm)는 그림 위 치수선에 바로 표시한다. 숫자는 fit.ts가 만든 PartDiff 값을 그대로 쓴다.
 * 비교할 수 없는 부위는 그림이 그려지도록 상대 값이나 비율로 채우고, 아래에 따로 표시한다.
 */
const FALLBACK: Record<Category, (d: Dims) => Dims> = {
  top: (d) => {
    const chest = d.chest ?? (d.shoulder ? d.shoulder / 0.9 : 55);
    return { shoulder: d.shoulder ?? chest * 0.9, chest, length: d.length ?? chest * 1.3, sleeve: d.sleeve ?? 22 };
  },
  bottom: (d) => {
    const waist = d.waist ?? (d.thigh ? d.thigh * 1.3 : 40);
    const thigh = d.thigh ?? waist * 0.75;
    return { waist, thigh, rise: d.rise ?? 28, hem: d.hem ?? thigh * 0.6, length: d.length ?? 100 };
  },
};

function shapes(diffs: PartDiff[], category: Category) {
  const ref: Dims = {};
  const tgt: Dims = {};
  const approx: string[] = [];
  for (const d of diffs) {
    const ok = d.status !== "missing" && d.status !== "basis_mismatch";
    if (ok) {
      ref[d.part] = d.reference as number;
      tgt[d.part] = d.target as number;
    } else {
      // 한쪽만 있으면 그 값으로 양쪽을 같게 그린다(비교 불가 부위)
      const v = d.status === "basis_mismatch" ? d.reference : (d.reference ?? d.target);
      if (v !== null && v !== undefined) {
        ref[d.part] = v;
        tgt[d.part] = v;
      }
      approx.push(d.label);
    }
  }
  return { ref: FALLBACK[category](ref), tgt: FALLBACK[category](tgt), approx };
}

/** 치수선 위치: [시작점, 끝점, 라벨 위치] */
type Dim = { a: [number, number]; b: [number, number]; at: [number, number] };

function topDims(g: TopGeo): Partial<Record<Part, Dim>> {
  const { S, C, A, hemSide, P, E, nor, dir, SL } = g;
  const off = (p: [number, number], k: number): [number, number] => [p[0] - nor[0] * k, p[1] - nor[1] * k];
  const mid: [number, number] = [P[0] + dir[0] * SL * 0.5, P[1] + dir[1] * SL * 0.5];
  const lx = -C / 2 + 4.5;
  return {
    shoulder: { a: [-S / 2, -3.5], b: [S / 2, -3.5], at: [0, -3.5] },
    chest: { a: [-C / 2, A[1] + 2], b: [C / 2, A[1] + 2], at: [C * 0.12, A[1] + 2] },
    length: { a: [lx, 1.5], b: [lx, hemSide], at: [lx, hemSide * 0.66] },
    sleeve: { a: off(P, 3), b: off(E, 3), at: off(mid, 3) },
  };
}

function bottomDims(g: BottomGeo, inseam: boolean): Partial<Record<Part, Dim>> {
  const { W, R, L, Tx, c, H, inner } = g;
  const lx = Tx + 5;
  return {
    waist: { a: [-W / 2, -3.5], b: [W / 2, -3.5], at: [0, -3.5] },
    thigh: { a: [0.8, R + 5], b: [Tx - 0.3, R + 5], at: [Tx * 0.55, R + 5] },
    rise: { a: [-lx, 0], b: [-lx, R], at: [-lx, R / 2] },
    hem: { a: [-(c + H / 2), L + 4], b: [-inner, L + 4], at: [-c, L + 4] },
    length: { a: [lx, inseam ? R : 0], b: [lx, L], at: [lx, inseam ? (R + L) / 2 : L / 2] },
  };
}

const TONE = { same: "#059669", slight: "#d97706", big: "#e11d48" };
const toneOf = (d: PartDiff) =>
  d.status === "same" ? TONE.same : d.status === "slightly_larger" || d.status === "slightly_smaller" ? TONE.slight : TONE.big;
const textOf = (d: PartDiff) => (d.status === "same" ? "같음" : `${(d.diff as number) > 0 ? "+" : "−"}${Math.abs(d.diff as number)}`);

export default function FitOverlay({
  category,
  subCategory,
  diffs,
  sizeLabel,
  lengthBasis = "total",
  refLengthBasis = "total",
}: {
  category: Category;
  /** 옷 종류별 그림(티셔츠·셔츠·니트·데님·슬랙스 …) */
  subCategory: SubCategory;
  diffs: PartDiff[];
  sizeLabel: string;
  /** 상품 하의 길이 기준(총장/인심) */
  lengthBasis?: Basis;
  /** 기준 옷 하의 길이 기준 */
  refLengthBasis?: Basis;
}) {
  const uid = useId().replace(/:/g, "");
  const [paper, setPaper] = useState(18);
  const [labels, setLabels] = useState(true);
  // 길이를 비교할 수 없으면 양쪽 모두 기준 옷 값으로 그리므로 기준 옷의 길이 기준을 쓴다
  const lengthMismatch = diffs.some((d) => d.part === "length" && d.status === "basis_mismatch");
  const drawBasis = lengthMismatch ? refLengthBasis : lengthBasis;
  const { ref, tgt, approx } = shapes(diffs, category);
  const col = PALETTE[subCategory];

  const tg = category === "top" ? topGeo(tgt, subCategory) : bottomGeo(tgt, drawBasis);
  const rg = category === "top" ? topGeo(ref, subCategory) : bottomGeo(ref, drawBasis);
  const dims = category === "top" ? topDims(tg as TopGeo) : bottomDims(tg as BottomGeo, drawBasis === "inseam");
  const comparable = diffs.filter((d) => d.status !== "missing" && d.status !== "basis_mismatch" && dims[d.part]);

  const margin = category === "top" ? 6 : 14;
  const mx = Math.max(tg.maxX, rg.maxX) + margin;
  const top = Math.min(tg.minY, rg.minY) - 8;
  const bottom = Math.max(tg.maxY, rg.maxY) + (category === "bottom" ? 9 : 5);
  const k = (mx * 2) / 320; // 화면 1px이 몇 cm인지
  const fs = 10.5 * k;
  const ph = 15 * k;

  return (
    <div className="rounded-xl bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">트레이싱지 겹쳐 보기</p>
        <div className="flex gap-3 text-[11px] text-neutral-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border" style={{ background: col.fill, borderColor: col.line }} />
            상품 {sizeLabel}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-emerald-600 bg-emerald-200" />내 기준 옷
          </span>
        </div>
      </div>
      <svg viewBox={`${-mx} ${top} ${mx * 2} ${bottom - top}`} className="mx-auto mt-2 block max-h-[26rem] w-full" role="img" aria-label="상품과 내 기준 옷을 겹친 그림">
        <defs>
          <linearGradient id={`${uid}-side`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.16" />
            <stop offset="0.22" stopColor="#000" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="0.78" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id={`${uid}-top`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.08" />
          </linearGradient>
          <FabricPattern id={`${uid}-fab`} sub={subCategory} />
          <filter id={`${uid}-shadow`} x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="0.8" stdDeviation="0.9" floodColor="#000" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* 상품: 실사 느낌 도식 */}
        <g filter={`url(#${uid}-shadow)`}>
          <path d={tg.outline} fill={col.fill} stroke={col.line} strokeWidth={0.5} strokeLinejoin="round" />
        </g>
        <path d={tg.outline} fill={`url(#${uid}-fab)`} />
        <path d={tg.outline} fill={`url(#${uid}-side)`} />
        <path d={tg.outline} fill={`url(#${uid}-top)`} />
        {category === "top" ? <TopDetails g={tg as TopGeo} sub={subCategory} /> : <BottomDetails g={tg as BottomGeo} sub={subCategory} />}

        {/* 내 기준 옷: 트레이싱지 */}
        <path d={rg.outline} fill="#34d399" fillOpacity={paper / 100} stroke="#047857" strokeWidth={0.75} strokeDasharray="1.8 1.2" strokeLinejoin="round" />

        {/* 부위별 차이 치수선 */}
        {labels
          ? comparable.map((d) => {
              const m = dims[d.part]!;
              const color = toneOf(d);
              const t = textOf(d);
              const pw = t.length * fs * 0.62 + fs * 1.1;
              return (
                <g key={d.part}>
                  <line x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke={color} strokeWidth={0.45} strokeOpacity={0.75} />
                  <circle cx={m.a[0]} cy={m.a[1]} r={0.6} fill={color} />
                  <circle cx={m.b[0]} cy={m.b[1]} r={0.6} fill={color} />
                  <rect x={m.at[0] - pw / 2} y={m.at[1] - ph / 2} width={pw} height={ph} rx={ph / 2} fill="#fff" stroke={color} strokeWidth={0.4} />
                  <text x={m.at[0]} y={m.at[1] + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={700} fill={color}>
                    {t}
                  </text>
                </g>
              );
            })
          : null}
      </svg>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-neutral-500">
        <label className="flex flex-1 items-center gap-2">
          트레이싱지
          <input type="range" min={0} max={70} value={paper} onChange={(e) => setPaper(Number(e.target.value))} className="flex-1 accent-emerald-600" />
        </label>
        <button type="button" onClick={() => setLabels(!labels)} className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5">
          치수 {labels ? "숨기기" : "보기"}
        </button>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
        숫자는 기준 옷보다 큰(+) 또는 작은(−) cm예요. 옷 색은 종류를 보여주는 예시예요.
        {approx.length ? (
          <>
            {" "}
            {approx.join(", ")}
            {eunNeun(approx.at(-1) ?? "")} 비교할 수 없어 같은 크기로 그렸어요.
          </>
        ) : null}
      </p>
    </div>
  );
}
