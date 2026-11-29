"use client";
import { useId, useState } from "react";
import type { Basis, Category, OverlayPhoto, Part, PartDiff, SubCategory } from "@/types/fitmap";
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
  photo = null,
  refPhoto = null,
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
  /** 상품 평면 사진(있으면 도식 대신 사진 위에 겹친다) */
  photo?: OverlayPhoto | null;
  /** 기준 옷의 평면 사진(기준 옷을 사진 있는 FIT MAP 상품에서 불러왔을 때). 있으면 사진끼리 겹친다 */
  refPhoto?: OverlayPhoto | null;
}) {
  const uid = useId().replace(/:/g, "");
  const [paper, setPaper] = useState(refPhoto ? 45 : 18);
  const [labels, setLabels] = useState(true);
  const [usePhoto, setUsePhoto] = useState(true);
  // 길이를 비교할 수 없으면 양쪽 모두 기준 옷 값으로 그리므로 기준 옷의 길이 기준을 쓴다
  const lengthMismatch = diffs.some((d) => d.part === "length" && d.status === "basis_mismatch");
  const drawBasis = lengthMismatch ? refLengthBasis : lengthBasis;
  const { ref, tgt, approx } = shapes(diffs, category);
  const col = PALETTE[subCategory];

  const tg = category === "top" ? topGeo(tgt, subCategory) : bottomGeo(tgt, drawBasis);
  const rg = category === "top" ? topGeo(ref, subCategory) : bottomGeo(ref, drawBasis);
  // 사진 배율: 상의는 총장, 하의는 허리단면(선택한 사이즈 실측)에 사진 길이를 맞춘다
  /** 사진 한 장을 실측(cm) 좌표에 놓는다: 상의는 총장, 하의는 허리단면으로 배율을 맞추고 목·허리 가운데를 x=0에 둔다 */
  const place = (ph: OverlayPhoto, d: Dims) => {
    const c = ph.calib;
    const s = c.by === "length" ? (d.length ?? 0) / Math.max(1, c.bottomY - c.topY) : (d.waist ?? 0) / Math.max(1, c.rightX - c.leftX);
    if (!s) return null;
    const cx = c.by === "length" ? c.centerX : (c.leftX + c.rightX) / 2;
    const path = "M" + ph.outline.map(([px, py]) => `${((px - cx) * s).toFixed(2)},${((py - c.topY) * s).toFixed(2)}`).join(" L") + " Z";
    return { s, cx, x: -cx * s, y: -c.topY * s, w: ph.width * s, h: ph.height * s, path };
  };
  const pic = (() => {
    if (!photo || !usePhoto) return null;
    const c = photo.calib;
    const pl = place(photo, tgt);
    if (!pl) return null;
    const { s, cx } = pl;
    // 기준 옷 트레이싱지: 사진 속 옷 윤곽을 기준 옷/상품 실측 비율만큼 가로·세로로 늘리거나 줄인다(같은 옷이면 사진과 딱 겹침)
    const ratio = (a?: number, b?: number) => (a && b ? a / b : 1);
    const comparableParts = new Set(diffs.filter((d) => d.status !== "missing" && d.status !== "basis_mismatch").map((d) => d.part));
    const pick = (parts: Part[]) => parts.find((p) => comparableParts.has(p));
    const xp = category === "top" ? pick(["chest", "shoulder"]) : pick(["thigh", "waist", "hem"]);
    const yp = pick(["length"]);
    const sx = xp ? ratio(ref[xp], tgt[xp]) : 1;
    const sy = yp ? ratio(ref[yp], tgt[yp]) : 1;
    const refPath =
      "M" + photo.outline.map(([px, py]) => `${((px - cx) * s * sx).toFixed(2)},${((py - c.topY) * s * sy).toFixed(2)}`).join(" L") + " Z";
    // 소매 끝: 윤곽에서 오른쪽 아래로 가장 멀리 나간 점(치수선 위치용)
    const cuff = photo.outline.reduce((best, p) => (p[0] - cx + p[1] > best[0] - cx + best[1] ? p : best), photo.outline[0]);
    return { ...pl, sx, sy, refPath, cuff: [(cuff[0] - cx) * s, (cuff[1] - c.topY) * s] as [number, number] };
  })();
  // 사진끼리 겹치기: 기준 옷 사진도 기준 옷 실측으로 배율을 맞춘다
  const refPic = pic && refPhoto ? place(refPhoto, ref) : null;
  const twoPhotos = Boolean(pic && refPic);
  const bodyHalf = Math.max(tgt.chest ?? 0, ref.chest ?? 0) / 2 + 1;
  const diffClip = twoPhotos && category === "top" ? { x: -bodyHalf, y: -2, w: bodyHalf * 2, h: Math.max(tgt.length ?? 0, ref.length ?? 0) + 6 } : null;

  const dims0 = category === "top" ? topDims(tg as TopGeo) : bottomDims(tg as BottomGeo, drawBasis === "inseam");
  // 사진일 때 소매 치수선은 사진 속 소매 끝으로 옮긴다
  const dims: typeof dims0 =
    pic && category === "top" && dims0.sleeve
      ? {
          ...dims0,
          sleeve: {
            a: [(tg as TopGeo).P[0], (tg as TopGeo).P[1]],
            b: pic.cuff,
            at: [((tg as TopGeo).P[0] + pic.cuff[0]) / 2 + 4, ((tg as TopGeo).P[1] + pic.cuff[1]) / 2 - 3],
          },
        }
      : dims0;
  const comparable = diffs.filter((d) => d.status !== "missing" && d.status !== "basis_mismatch" && dims[d.part]);


  const margin = category === "top" ? 6 : 14;
  const mx = Math.max(tg.maxX, rg.maxX, pic ? Math.max(-pic.x, pic.x + pic.w) * Math.max(1, pic.sx) : 0, refPic ? Math.max(-refPic.x, refPic.x + refPic.w) : 0) + margin;
  const top = Math.min(tg.minY, rg.minY, pic ? pic.y : 0) - 8;
  const bottom = Math.max(tg.maxY, rg.maxY, pic ? (pic.y + pic.h) * Math.max(1, pic.sy) : 0, refPic ? refPic.y + refPic.h : 0) + (category === "bottom" ? 9 : 5);
  const k = (mx * 2) / 320; // 화면 1px이 몇 cm인지
  const fs = 10.5 * k;
  const ph = 15 * k;

  return (
    <div className="rounded-xl bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">트레이싱지 겹쳐 보기</p>
        <div className="flex gap-3 text-[11px] text-neutral-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border" style={pic ? { background: "#d4d4d4", borderColor: "#a3a3a3" } : { background: col.fill, borderColor: col.line }} />
            상품 {sizeLabel}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-emerald-600 bg-emerald-200" />내 기준 옷{twoPhotos ? "(사진)" : ""}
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
          <pattern id={`${uid}-hatch-big`} width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="1.6" height="1.6" fill="#e11d48" fillOpacity="0.28" />
            <line x1="0" y1="0" x2="0" y2="1.6" stroke="#e11d48" strokeWidth="0.7" strokeOpacity="0.85" />
          </pattern>
          <pattern id={`${uid}-hatch-small`} width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="1.6" height="1.6" fill="#2563eb" fillOpacity="0.28" />
            <line x1="0" y1="0" x2="0" y2="1.6" stroke="#2563eb" strokeWidth="0.7" strokeOpacity="0.85" />
          </pattern>
          {diffClip ? (
            <clipPath id={`${uid}-body`}>
              <rect x={diffClip.x} y={diffClip.y} width={diffClip.w} height={diffClip.h} />
            </clipPath>
          ) : null}
          <filter id={`${uid}-shadow`} x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="0.8" stdDeviation="0.9" floodColor="#000" floodOpacity="0.18" />
          </filter>
        </defs>

        {pic && photo ? (
          /* 상품: 실제 평면 사진 */
          <image href={photo.src} x={pic.x} y={pic.y} width={pic.w} height={pic.h} preserveAspectRatio="none" filter={`url(#${uid}-shadow)`} />
        ) : (
          /* 상품: 실사 느낌 도식 */
          <>
            <g filter={`url(#${uid}-shadow)`}>
              <path d={tg.outline} fill={col.fill} stroke={col.line} strokeWidth={0.5} strokeLinejoin="round" />
            </g>
            <path d={tg.outline} fill={`url(#${uid}-fab)`} />
            <path d={tg.outline} fill={`url(#${uid}-side)`} />
            <path d={tg.outline} fill={`url(#${uid}-top)`} />
            {category === "top" ? <TopDetails g={tg as TopGeo} sub={subCategory} /> : <BottomDetails g={tg as BottomGeo} sub={subCategory} />}
          </>
        )}

        {/* 내 기준 옷: 트레이싱지 */}
        {pic && refPic && refPhoto ? (
          <>
            {/* 내 기준 옷 사진을 반투명 트레이싱지처럼 겹친다 */}
            <image href={refPhoto.src} x={refPic.x} y={refPic.y} width={refPic.w} height={refPic.h} preserveAspectRatio="none" opacity={paper / 100} />
            {/* 차이 나는 곳: 상품이 더 큰 곳(빨강) / 상품이 더 작은 곳(파랑) */}
            <mask id={`${uid}-big`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
              <path d={pic.path} fill="#fff" />
              <path d={refPic.path} fill="#000" />
            </mask>
            <mask id={`${uid}-small`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
              <path d={refPic.path} fill="#fff" />
              <path d={pic.path} fill="#000" />
            </mask>
            <g clipPath={diffClip ? `url(#${uid}-body)` : undefined}>
              <rect x={-mx} y={top} width={mx * 2} height={bottom - top} fill={`url(#${uid}-hatch-big)`} mask={`url(#${uid}-big)`} />
              <rect x={-mx} y={top} width={mx * 2} height={bottom - top} fill={`url(#${uid}-hatch-small)`} mask={`url(#${uid}-small)`} />
            </g>
            <path d={refPic.path} fill="none" stroke="#047857" strokeWidth={0.6} strokeDasharray="1.8 1.2" strokeLinejoin="round" />
          </>
        ) : (
          <path d={pic ? pic.refPath : rg.outline} fill="#34d399" fillOpacity={paper / 100} stroke="#047857" strokeWidth={0.75} strokeDasharray="1.8 1.2" strokeLinejoin="round" />
        )}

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
      <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-500">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0">트레이싱지</span>
          <input type="range" min={0} max={70} value={paper} onChange={(e) => setPaper(Number(e.target.value))} className="min-w-0 flex-1 accent-emerald-600" />
        </label>
        {photo ? (
          <button type="button" onClick={() => setUsePhoto(!usePhoto)} className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5">
            {usePhoto ? "그림" : "사진"}
          </button>
        ) : null}
        <button type="button" onClick={() => setLabels(!labels)} className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5">
          치수 {labels ? "끄기" : "켜기"}
        </button>
      </div>
      {twoPhotos ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-600">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rose-500 bg-rose-200" />
            상품이 더 큰 곳
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-blue-500 bg-blue-200" />
            상품이 더 작은 곳
          </span>
        </div>
      ) : null}
      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
        숫자는 기준 옷보다 큰(+) 또는 작은(−) cm예요.{" "}
        {pic
          ? [
              `사진은 ${category === "top" ? "총장" : "허리단면"} 실측에 맞춰 크기를 조절했어요.`,
              twoPhotos ? "기준 옷 사진을 반투명하게 겹쳤어요. 사진마다 옷을 펼친 자세가 조금씩 달라 색 표시는 참고용이에요." : "",
              twoPhotos && category === "top" ? "소매는 펼친 각도 차이가 커서 색으로 표시하지 않아요." : "",
            ]
              .filter(Boolean)
              .join(" ")
          : "옷 색은 종류를 보여주는 예시예요."}
        {approx.length ? (
          <>
            {" "}
            {approx.join(", ")}
            {eunNeun(approx.at(-1) ?? "")} 비교할 수 없어 같은 크기로 그렸어요.
          </>
        ) : null}
        {pic ? <span className="mt-0.5 block">{[photo?.note, twoPhotos && refPhoto?.note !== photo?.note ? refPhoto?.note : ""].filter(Boolean).join(" / ")}</span> : null}
      </p>
    </div>
  );
}
