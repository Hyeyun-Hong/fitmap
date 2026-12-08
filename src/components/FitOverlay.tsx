"use client";
import { useId, useState } from "react";
import type { Basis, Category, OverlayPhoto, Part, PartDiff, SubCategory } from "@/types/fitmap";
import { eunNeun } from "@/lib/prompts";
import { PARAMS } from "@/lib/fit";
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

type Pt2 = [number, number];

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);

/** 가로선 y와 윤곽이 만나는 x 좌표들(왼쪽부터) */
function rowHits(poly: Pt2[], y: number): number[] {
  const xs: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
  }
  return xs.sort((a, b) => a - b);
}

/** 점 (x, y)가 속한 가로 구간(옷감이 있는 구간). 못 찾으면 null */
function spanAt(poly: Pt2[], x: number, y: number): [number, number] | null {
  for (const yy of [y + 0.05, y - 0.05]) {
    const xs = rowHits(poly, yy);
    for (let i = 0; i + 1 < xs.length; i += 2) if (x >= xs[i] - 0.4 && x <= xs[i + 1] + 0.4) return [xs[i], xs[i + 1]];
  }
  return null;
}

/**
 * 상의 사진 윤곽을 부위별 차이만큼 바꿔 기준 옷 윤곽을 만든다.
 * 몸판: 어깨 높이에선 어깨 차이, 겨드랑이 아래에선 가슴 차이만큼 폭을 바꾸고, 겨드랑이 아래를 늘이거나 줄여 기장 차이를 맞춘다.
 * 소매: 어깨 끝을 따라 옮긴 뒤 소매 방향으로 소매길이 차이만큼 늘이거나 줄인다.
 * d*: 기준 옷 − 상품(cm). 비교할 수 없는 부위는 0.
 */
function warpTop(
  poly: Pt2[],
  o: { S: number; C: number; L: number; yS: number; yA: number; dS: number; dC: number; dL: number; dSL: number },
): Pt2[] {
  const cuffR = poly.reduce((b, p) => (p[0] + p[1] > b[0] + b[1] ? p : b), poly[0]);
  const cuffL = poly.reduce((b, p) => (-p[0] + p[1] > -b[0] + b[1] ? p : b), poly[0]);
  const half = (y: number) => (y <= o.yS ? o.S / 2 : lerp(o.S / 2, o.C / 2, (y - o.yS) / (o.yA - o.yS)));
  const dBody = (y: number) => (y <= o.yS ? o.dS : lerp(o.dS, o.dC, (y - o.yS) / (o.yA - o.yS)));
  const stretch = (y: number) => (y <= o.yA ? y : o.yA + ((y - o.yA) * (o.L + o.dL - o.yA)) / Math.max(1, o.L - o.yA));
  // 몸판·소매를 if로 나누면 경계에서 점이 튀어 꼬리 같은 삐침이 생겨서, 모든 점에 같은 식을 쓰고 소매 몫만 부드럽게 더한다
  const smooth = (v: number) => {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
  };
  // 소매 방향은 양쪽 평균을 좌우 대칭으로 쓴다(한쪽 소매 끝을 밑단 모서리로 잘못 잡으면 그림이 한쪽으로 쏠려서)
  const unit = (q: Pt2, side: number): Pt2 => {
    const v: Pt2 = [q[0] - (side * o.S) / 2, q[1] - o.yS];
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
  };
  const uR = unit(cuffR, 1);
  const uL = unit(cuffL, -1);
  const dirX = (Math.abs(uR[0]) + Math.abs(uL[0])) / 2;
  const dirY = (uR[1] + uL[1]) / 2;
  const reach = (Math.hypot(cuffR[0] - o.S / 2, cuffR[1] - o.yS) + Math.hypot(cuffL[0] + o.S / 2, cuffL[1] - o.yS)) / 2 || 1;
  return poly.map(([x, y]) => {
    const side = x >= 0 ? 1 : -1;
    const h = Math.max(1, half(y));
    // 몸판 폭 차이: 높이별 몸판 반폭 비율로 늘이거나 줄인다(소매 점도 같은 비율로 따라 움직인다)
    const bx = x * ((h + dBody(y) / 2) / h);
    const by = stretch(y);
    // 소매 길이 차이: 몸판 밖으로 나간 정도(0~5cm)와 소매 방향 위치(어깨 끝 → 소매 끝)만큼만 더한다
    const out = smooth((Math.abs(x) - h) / 5);
    if (out === 0 || y < o.yS - 2) return [bx, by];
    const dir: Pt2 = [side * dirX, dirY];
    const t = clamp01(((x - (side * o.S) / 2) * dir[0] + (y - o.yS) * dir[1]) / reach);
    return [bx + dir[0] * o.dSL * t * out, by + dir[1] * o.dSL * t * out];
  });
}

/**
 * 하의 사진 윤곽을 부위별 차이만큼 바꾼다.
 * 가랑이 위: 허리에서 엉덩이로 갈수록 허리 차이 → 양쪽 허벅지 차이로 폭을 바꾼다.
 * 가랑이 아래: 다리마다 안쪽 선은 두고 바깥쪽으로 허벅지 → 밑단 차이만큼 폭을 바꾼다.
 * 세로: 밑위와 기장 차이만큼 늘이거나 줄인다.
 */
function warpBottom(poly: Pt2[], o: { R: number; dW: number; dT: number; dH: number; dR: number; dL: number }): Pt2[] {
  const bottomY = Math.max(...poly.map((p) => p[1]));
  const R = Math.min(o.R, bottomY - 5);
  const yOut = (y: number) =>
    y <= R ? (y * (R + o.dR)) / R : R + o.dR + ((y - R) * (bottomY + o.dL - (R + o.dR))) / Math.max(1, bottomY - R);
  // 그 높이에서 옷 전체 폭(벨트 고리 같은 작은 틈에 휘둘리지 않게 가장 바깥 두 점을 쓴다)
  const fullWidth = (y: number) => {
    const xs = [...rowHits(poly, y + 0.05), ...rowHits(poly, y - 0.05), ...poly.filter((p) => Math.abs(p[1] - y) < 1).map((p) => p[0])];
    return xs.length ? Math.max(...xs.map(Math.abs)) * 2 : 0;
  };
  return poly.map(([x, y]) => {
    // 밑단 모서리처럼 그 높이에서 다리 폭이 아주 좁게 잡히면 조금씩 위에서 다시 찾는다(밑단 안쪽 꼬리 방지)
    let span: [number, number] | null = null;
    for (const up of [0, 1, 2.5, 4]) {
      span = spanAt(poly, x, Math.min(y, bottomY - 0.6) - up);
      if (span && span[1] - span[0] >= 4) break;
    }
    const legW = span ? span[1] - span[0] : 0;
    const joined = !span || (span[0] < 0 && span[1] > 0) || legW < 4;
    if (y <= R || joined) {
      const dFull = y <= R ? lerp(o.dW, 2 * o.dT, y / R) : 2 * lerp(o.dT, o.dH, (y - R) / Math.max(1, bottomY - R));
      const w = Math.max(10, fullWidth(y));
      return [x * (1 + dFull / w), yOut(y)];
    }
    const dLeg = lerp(o.dT, o.dH, (y - R) / Math.max(1, bottomY - R));
    const inner = x >= 0 ? span![0] : span![1];
    return [inner + (x - inner) * (1 + dLeg / legW), yOut(y)];
  });
}


const REF_SHAPE_NAME: Record<SubCategory, string> = { tshirt: "티셔츠", shirt: "셔츠", knit: "니트", sweat: "맨투맨·후드", outer: "아우터", denim: "데님", slacks: "슬랙스", cotton: "코튼 팬츠", jogger: "조거 팬츠", etc: "바지" };

/** 차이가 입었을 때 어떤 느낌인지 한 줄(상품이 [클 때, 작을 때]). 단정하지 않게 쓴다 */
const MEANING: Partial<Record<Part | "topLength", [string, string]>> = {
  shoulder: ["어깨선이 더 내려와 보일 수 있어요", "어깨가 더 좁게 맞을 수 있어요"],
  chest: ["몸통이 더 여유 있어요", "몸통이 더 붙을 수 있어요"],
  topLength: ["엉덩이를 더 덮어요", "더 짧게 떨어져요"],
  sleeve: ["소매가 손목 아래로 더 내려와요", "손목이 더 드러날 수 있어요"],
  waist: ["허리가 더 넉넉해요", "허리가 더 조일 수 있어요"],
  thigh: ["허벅지가 더 여유 있어요", "허벅지가 더 붙을 수 있어요"],
  rise: ["밑위가 깊어 허리가 더 높이 올라와요", "밑위가 얕아 더 낮게 걸쳐져요"],
  hem: ["밑단이 더 넓게 떨어져요", "밑단이 더 좁아요"],
  length: ["밑단이 더 길게 내려와요", "발목이 더 드러날 수 있어요"],
};

const SHORT: Record<Part, string> = { shoulder: "어깨", chest: "가슴", length: "기장", sleeve: "소매", waist: "허리", thigh: "허벅지", rise: "밑위", hem: "밑단" };
/** 빗금과 같은 색: 상품이 더 크면 빨강, 더 작으면 파랑 */
const toneOf = (d: PartDiff) => ((d.diff as number) > 0 ? "#e11d48" : "#2563eb");
const textOf = (d: PartDiff) => `${SHORT[d.part]} ${(d.diff as number) > 0 ? "+" : "−"}${Math.abs(d.diff as number)}`;


/**
 * 차이 막대: '내 옷'과 '상품' 막대의 끝부분만 잘라 크게 그린다(앞부분은 물결 표시로 생략).
 * 차이가 막대 폭의 40% 안팎을 차지하도록 확대해서 1~2cm 차이도 잘 보인다.
 */
function DiffRuler({ reference, target, color }: { reference: number; target: number; color: string }) {
  const gap = Math.abs(target - reference);
  const span = Math.max(4, gap / 0.4);
  const end = Math.max(reference, target);
  const start = end - span * 0.92;
  const X0 = 40;
  const X1 = 228;
  const x = (v: number) => X0 + ((v - start) / span) * (X1 - X0);
  const lo = Math.min(x(reference), x(target));
  const hi = Math.max(x(reference), x(target));
  const zig = (y: number, h: number) => `M${X0 - 3},${y - 1} l4,${h / 4 + 1} l-4,${h / 4} l4,${h / 4} l-4,${h / 4 + 1}`;
  const bar = (y: number, v: number, fill: string, label: string, dark: boolean) => (
    <g>
      <text x={0} y={y + 9} fontSize={9.5} fill="#525252">
        {label}
      </text>
      <rect x={X0 - 2} y={y} width={x(v) - X0 + 2} height={13} rx={3} fill={fill} />
      <path d={zig(y, 13)} fill="none" stroke="#fff" strokeWidth={2} />
      <text x={x(v) - 4} y={y + 9.6} fontSize={9} fontWeight={700} textAnchor="end" fill={dark ? "#fff" : "#065f46"}>
        {v}cm
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 240 62" className="mt-1 block w-full" role="img" aria-label={`내 옷 ${reference}cm, 상품 ${target}cm`}>
      <rect x={lo} y={4} width={Math.max(1.5, hi - lo)} height={54} fill={color} fillOpacity={0.14} />
      <line x1={lo} x2={lo} y1={4} y2={58} stroke={color} strokeWidth={1.2} strokeDasharray="2 2" />
      <line x1={hi} x2={hi} y1={4} y2={58} stroke={color} strokeWidth={1.2} strokeDasharray="2 2" />
      {bar(12, reference, "#a7f3d0", "내 옷", false)}
      {bar(36, target, "#404040", "상품", true)}
    </svg>
  );
}

export default function FitOverlay({
  category,
  subCategory,
  diffs,
  sizeLabel,
  lengthBasis = "total",
  refLengthBasis = "total",
  photo = null,
  refSub,
  refPhoto = null,
  showZooms = false,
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
  /** 기준 옷 종류(셔츠·후드 등). 모르면 티셔츠·코튼 팬츠 모양으로 그린다 */
  refSub?: SubCategory;
  /** 기준 옷을 FIT MAP 상품에서 불러왔으면 그 상품 사진(윤곽을 기준 옷 모양으로 쓴다) */
  refPhoto?: OverlayPhoto | null;
  /** '차이 나는 곳 크게 보기'를 그림 아래에 붙일지(비교 결과 자세히 화면에서만) */
  showZooms?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const [paper, setPaper] = useState(45);
  // 겹치기 모션을 다시 틀 때마다 올려서 애니메이션을 처음부터 다시 시작한다
  const [play, setPlay] = useState(0);
  const [labels, setLabels] = useState(true);
  const hatch = labels; // 치수 끄기를 누르면 차이 빗금도 같이 끈다
  const [usePhoto, setUsePhoto] = useState(true);
  // 트레이싱지 모양: 내 옷 모양(기준 옷 종류·사진 윤곽) 또는 실측만(상품 모양을 기준 옷 실측에 맞춘 것)
  const [ownShape, setOwnShape] = useState(true);
  // 길이를 비교할 수 없으면 양쪽 모두 기준 옷 값으로 그리므로 기준 옷의 길이 기준을 쓴다
  const lengthMismatch = diffs.some((d) => d.part === "length" && d.status === "basis_mismatch");
  const drawBasis = lengthMismatch ? refLengthBasis : lengthBasis;
  const { ref, tgt, approx } = shapes(diffs, category);
  const col = PALETTE[subCategory];

  const tg = category === "top" ? topGeo(tgt, subCategory) : bottomGeo(tgt, drawBasis);
  // 기준 옷 모양: 종류를 알면 그 종류(셔츠·후드…), 모르면 상의는 티셔츠, 하의는 코튼 팬츠
  const TOP_SUBS: SubCategory[] = ["tshirt", "shirt", "knit", "sweat", "outer"];
  const refShapeSub: SubCategory =
    category === "top" ? (refSub && TOP_SUBS.includes(refSub) ? refSub : "tshirt") : refSub && !TOP_SUBS.includes(refSub) ? refSub : "cotton";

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
    const pts: Pt2[] = photo.outline.map(([px, py]) => [(px - cx) * s, (py - c.topY) * s]);
    let crotch: { prod: number; ref: number } | null = null;
    if (category === "bottom") {
      const bottomY = Math.max(...pts.map((p) => p[1]));
      crotch = { prod: Math.min((tg as BottomGeo).R, bottomY - 5), ref: bottomGeo(ref, drawBasis).R };
    }
    // 소매 끝: 윤곽에서 오른쪽 아래로 가장 멀리 나간 점(치수선 위치용)
    const cuff = photo.outline.reduce((best, p) => (p[0] - cx + p[1] > best[0] - cx + best[1] ? p : best), photo.outline[0]);
    return { ...pl, pts, crotch, cuff: [(cuff[0] - cx) * s, (cuff[1] - c.topY) * s] as [number, number] };
  })();
  // 차이 표시에 쓸 두 윤곽: 사진이면 사진 속 옷 윤곽(상품)과 그것을 기준 옷 비율로 늘이고 줄인 윤곽, 아니면 도식 윤곽
  // 기준 옷 도식: 소매 자세는 상품(사진이면 사진 속 소매 방향)과 맞춘다
  const tgTop = tg as TopGeo;
  const poseDeg =
    category === "top"
      ? pic
        ? (Math.atan2(pic.cuff[1] - tgTop.P[1], pic.cuff[0] - tgTop.P[0]) * 180) / Math.PI
        : (Math.atan2(tgTop.dir[1], tgTop.dir[0]) * 180) / Math.PI
      : 0;
  const rg = category === "top" ? topGeo(ref, ownShape ? refShapeSub : subCategory, poseDeg) : bottomGeo(ref, drawBasis);
  // 기준 옷 트레이싱지 모양: FIT MAP 상품에서 불러온 옷이면 그 상품 사진 윤곽(기준 옷 실측에 맞춰 배치), 아니면 종류별 도식
  const refPic = (() => {
    if (!ownShape || !refPhoto || (refPhoto.calib.by === "length") !== (category === "top")) return null;
    const pl = place(refPhoto, ref);
    if (!pl) return null;
    // 소매를 돌려 자세를 맞추던 처리는 윤곽에 꼬리 같은 삐침을 만들어서 뺐다(평면 사진은 대부분 소매가 아래로 내려와 있다)
    const pts: Pt2[] = refPhoto.outline.map(([px, py]) => [(px - pl.cx) * pl.s, (py - refPhoto.calib.topY) * pl.s]);
    const path = "M" + pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L") + " Z";
    return { path, pts };
  })();
  // 실측만 모드: 상품 사진 윤곽을 부위별 실측 차이만큼 늘이고 줄인 윤곽(모양은 상품과 같고 크기만 기준 옷)
  const measPts = (() => {
    if (ownShape || !pic) return null;
    const cmp = new Set(diffs.filter((d) => d.status !== "missing" && d.status !== "basis_mismatch").map((d) => d.part));
    const dd = (p: Part) => (cmp.has(p) ? (ref[p] ?? 0) - (tgt[p] ?? 0) : 0);
    if (category === "top") {
      const g = tg as TopGeo;
      const dS = cmp.has("shoulder") ? dd("shoulder") : dd("chest");
      const dC = cmp.has("chest") ? dd("chest") : dd("shoulder");
      return warpTop(pic.pts, { S: g.S, C: g.C, L: g.L, yS: g.P[1], yA: g.A[1], dS, dC, dL: dd("length"), dSL: dd("sleeve") });
    }
    const g = tg as BottomGeo;
    const dLen = cmp.has("length") ? (rg as BottomGeo).L - g.L : 0;
    return warpBottom(pic.pts, { R: g.R, dW: dd("waist"), dT: dd("thigh"), dH: dd("hem"), dR: dd("rise"), dL: dLen });
  })();
  const refPts: Pt2[] | null = refPic ? refPic.pts : measPts;
  const refMaxX = refPts ? Math.max(...refPts.map((p) => Math.abs(p[0]))) : rg.maxX;
  const refMaxY = refPts ? Math.max(...refPts.map((p) => p[1])) : rg.maxY;
  const refMinY = refPts ? Math.min(...refPts.map((p) => p[1])) : rg.minY;
  const prodOutline = pic ? pic.path : tg.outline;
  // 밑위 차이: 가랑이 높이가 위아래로 바뀌는 건 윤곽 안쪽이라 잘 안 보여서, 두 가랑이 높이 사이를 가로 띠로 칠한다
  const riseDiff = category === "bottom" ? diffs.find((d) => d.part === "rise" && d.status !== "same" && d.status !== "missing" && d.status !== "basis_mismatch") : undefined;
  const crotchY = pic ? pic.crotch : category === "bottom" ? { prod: (tg as BottomGeo).R, ref: (rg as BottomGeo).R } : null;
  const riseBand = riseDiff && crotchY && Math.abs(crotchY.ref - crotchY.prod) > 0.3 ? { ...crotchY, big: (riseDiff.diff as number) > 0 } : null;
  const refOutline = refPts ? "M" + refPts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L") + " Z" : rg.outline;

  const dims0 = category === "top" ? topDims(tg as TopGeo) : bottomDims(tg as BottomGeo, drawBasis === "inseam");
  const refDims = category === "top" ? topDims(rg as TopGeo) : bottomDims(rg as BottomGeo, drawBasis === "inseam");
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
  const comparable = diffs.filter((d) => d.status !== "missing" && d.status !== "basis_mismatch");
  // 그림에는 측정 오차보다 크게 차이 나는 부위만 표시하고, 거의 같은 부위는 아래에 모은다
  const changed = comparable.filter((d) => d.status !== "same" && dims[d.part]);
  // 크게 보기는 1cm 넘게 차이 나는 부위를 모두 보여준다(오차 범위 안의 1~2cm 차이 포함)
  const zoomParts = comparable.filter((d) => Math.abs(d.diff as number) > 1 && dims[d.part]);
  const sameParts = comparable.filter((d) => d.status === "same").map((d) => SHORT[d.part]);


  const margin = category === "top" ? 6 : 14;
  const mx = Math.max(tg.maxX, refMaxX, pic ? Math.max(-pic.x, pic.x + pic.w) : 0) + margin;
  const top = Math.min(tg.minY, refMinY, pic ? pic.y : 0) - 8;
  const bottom = Math.max(tg.maxY, refMaxY, pic ? pic.y + pic.h : 0) + (category === "bottom" ? 9 : 5);
  const k = (mx * 2) / 320; // 화면 1px이 몇 cm인지
  const fs = 12 * k;
  const ph = 18 * k;
  // 라벨끼리 겹치면 아래로 비켜 놓는다(그림이 작을 때 가슴·기장 라벨이 겹치는 문제)
  const placed: { d: PartDiff; m: Dim; at: [number, number]; pw: number }[] = [];
  for (const d of changed) {
    const m = dims[d.part]!;
    const pw = textOf(d).length * fs * 0.72 + fs * 1.2;
    const at: [number, number] = [m.at[0], m.at[1]];
    for (let tries = 0; tries < 6; tries++) {
      const hit = placed.find((q) => Math.abs(q.at[0] - at[0]) < (q.pw + pw) / 2 + fs * 0.3 && Math.abs(q.at[1] - at[1]) < ph + fs * 0.2);
      if (!hit) break;
      at[1] = hit.at[1] + ph + fs * 0.35;
    }
    placed.push({ d, m, at, pw });
  }

  const WORD: Partial<Record<Part, [string, string]>> = { length: ["길어요", "짧아요"], sleeve: ["길어요", "짧아요"], rise: ["길어요", "짧아요"] };
  /** 작은 그림에서 보여줄 자리: 그 부위의 상품 끝과 기준 옷 끝이 함께 들어오게 자른다 */
  const cropOf = (d: PartDiff): [number, number, number, number] => {
    let c: Pt2;
    if (category === "top") {
      const a = tg as TopGeo;
      const b = rg as TopGeo;
      if (d.part === "shoulder") c = [(a.S + b.S) / 4, 2];
      else if (d.part === "chest") c = [(a.C + b.C) / 4, (a.A[1] + b.A[1]) / 2 + 2];
      else if (d.part === "sleeve") {
        const e: Pt2 = pic ? pic.cuff : [a.E[0], a.E[1]];
        c = [(e[0] + b.E[0]) / 2, (e[1] + b.E[1]) / 2];
      } else c = [a.C * 0.3, (a.hemSide + b.hemSide) / 2];
    } else {
      const a = tg as BottomGeo;
      const b = rg as BottomGeo;
      if (d.part === "waist") c = [(a.W + b.W) / 4, 1];
      else if (d.part === "thigh") c = [(a.Tx + b.Tx) / 2, (a.R + b.R) / 2 + 5];
      else if (d.part === "rise") c = [0, crotchY ? (crotchY.prod + crotchY.ref) / 2 : (a.R + b.R) / 2];
      else if (d.part === "hem") c = [(a.c + a.H / 2 + b.c + b.H / 2) / 2, (a.L + b.L) / 2 - 2];
      else c = [a.c, (a.L + b.L) / 2];
    }
    const size = Math.max(category === "top" ? 22 : 28, Math.abs(d.diff as number) * 2.5 + 10);
    return [c[0] - size / 2, c[1] - size / 2, size, size];
  };
  // 차이 나는 곳 크게 보기: 부위마다 '내 옷' 막대와 '상품' 막대 끝부분을 나란히 그려 차이를 크게 보여준다
  const zooms = zoomParts.slice(0, 4).map((d) => {
    const v = d.diff as number;
    const [bigWord, smallWord] = WORD[d.part] ?? ["커요", "작아요"];
    const both = d.part === "shoulder" || d.part === "chest" || d.part === "waist";
    return {
      d,
      text: `${SHORT[d.part]} ${Math.abs(v)}cm ${v > 0 ? bigWord : smallWord}`,
      sub: [both ? `한쪽에 ${Math.abs(v) / 2}cm씩` : "", d.status === "same" ? `측정 오차(${PARAMS.errorMargin}cm) 안` : ""].filter(Boolean).join(" · "),
      meaning: MEANING[category === "top" && d.part === "length" ? "topLength" : d.part]?.[v > 0 ? 0 : 1] ?? "",
      box: cropOf(d),
    };
  });

  return (
    <div className="rounded-xl bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">트레이싱지 겹쳐 보기</p>
        <div className="flex gap-3 text-[11px] text-neutral-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border" style={pic ? { background: "#d4d4d4", borderColor: "#262626" } : { background: col.fill, borderColor: "#262626" }} />
            상품 {sizeLabel}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-emerald-600 bg-emerald-50" />내 기준 옷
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
          {/* 상품이 더 큰 곳은 상품(사진) 위에 칠하므로 사진이 비쳐 보이게 옅은 빗금으로 */}
          <pattern id={`${uid}-hatch-big`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2.4" height="2.4" fill="#e11d48" fillOpacity="0.32" />
            <line x1="0" y1="0" x2="0" y2="2.4" stroke="#e11d48" strokeWidth="0.8" />
          </pattern>
          {/* 상품이 더 작은 곳 = 내 기준 옷만 있는 곳: 연두색 종이가 비쳐 보이게 옅은 파란 줄 */}
          <pattern id={`${uid}-hatch-small`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="2.4" height="2.4" fill="#2563eb" fillOpacity="0.12" />
            <line x1="0" y1="0" x2="0" y2="2.4" stroke="#2563eb" strokeWidth="0.6" />
          </pattern>
          <filter id={`${uid}-shadow`} x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="0.8" stdDeviation="0.9" floodColor="#000" floodOpacity="0.18" />
          </filter>
        </defs>

        <g id={`${uid}-scene`}>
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
        {/* 차이 나는 곳: 상품이 더 큰 곳(빨강 빗금) / 상품이 더 작은 곳(파랑 빗금) */}
        <mask id={`${uid}-big`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
          <path d={prodOutline} fill="#fff" />
          <path d={refOutline} fill="#000" />
        </mask>
        <mask id={`${uid}-small`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
          <path d={refOutline} fill="#fff" />
          <path d={prodOutline} fill="#000" />
        </mask>
        {/* 선 굵기 때문에 윤곽이 실제보다 커 보이지 않게: 상품 실선은 바깥쪽으로만, 기준 옷 점선은 안쪽으로만 그린다 */}
        <mask id={`${uid}-out-prod`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
          <rect x={-mx} y={top} width={mx * 2} height={bottom - top} fill="#fff" />
          <path d={prodOutline} fill="#000" />
        </mask>
        <clipPath id={`${uid}-in-ref`}>
          <path d={refOutline} />
        </clipPath>
        {/* 내 기준 옷: 트레이싱지(윤곽 안쪽만 칠하고 선도 안쪽으로) */}
        {/* 트레이싱지가 옆에서 미끄러져 와 상품 위에 겹쳐지는 모션(처음 열 때 · '다시 겹치기') */}
        <g key={`trace-${play}`} className="fm-trace-in" style={{ ["--fm-dx" as string]: `${(mx * 0.9).toFixed(1)}px` }}>
          <g clipPath={`url(#${uid}-in-ref)`}>
            {/* 반투명한 흰 종이(트레이싱지) 위에 연한 초록을 살짝: 종이 밖으로 삐져나온 상품 부분이 진하게 남아 눈에 띈다 */}
            <path d={refOutline} fill="#f0fdf4" fillOpacity={paper / 100} stroke="#fff" strokeWidth={2.4} strokeOpacity={0.85} strokeLinejoin="round" />
            {/* 상품 밖으로 나온 기준 옷 부분(상품이 더 작은 곳)은 흰 바탕에서도 보이게 연두색 종이로 */}
            <path d={refOutline} fill="#6ee7b7" fillOpacity={paper / 100} mask={`url(#${uid}-out-prod)`} />
            {/* 기준 옷 디테일: 종류별 칼라·후드·주머니·밑단 선 등을 초록 선으로 */}
            <g opacity={ownShape ? 0.55 : 0}>
              {category === "top" ? (
                <TopDetails g={rg as TopGeo} sub={refShapeSub} ink="#047857" />
              ) : (
                <BottomDetails g={rg as BottomGeo} sub={refShapeSub} ink="#047857" />
              )}
            </g>
            <path d={refOutline} fill="none" stroke="#047857" strokeWidth={1.4} strokeDasharray="1.8 1.2" strokeLinejoin="round" />
          </g>
        </g>
        <g key={`diff-${play}`} className="fm-diff-in">
        {diffs.length ? (
          <g opacity={hatch ? 1 : 0}>
            <rect x={-mx} y={top} width={mx * 2} height={bottom - top} fill={`url(#${uid}-hatch-big)`} mask={`url(#${uid}-big)`} />
            <rect x={-mx} y={top} width={mx * 2} height={bottom - top} fill={`url(#${uid}-hatch-small)`} mask={`url(#${uid}-small)`} />
          </g>
        ) : null}
        {riseBand && hatch ? (
          <g>
            <mask id={`${uid}-rise`} maskUnits="userSpaceOnUse" x={-mx} y={top} width={mx * 2} height={bottom - top}>
              <path d={riseBand.big ? prodOutline : refOutline} fill="#fff" />
            </mask>
            <rect
              x={-mx}
              y={Math.min(riseBand.prod, riseBand.ref)}
              width={mx * 2}
              height={Math.abs(riseBand.prod - riseBand.ref)}
              fill={`url(#${uid}-hatch-${riseBand.big ? "big" : "small"})`}
              mask={`url(#${uid}-rise)`}
            />
            <line x1={-mx + margin * 0.6} x2={mx - margin * 0.6} y1={riseBand.prod} y2={riseBand.prod} stroke="#404040" strokeWidth={0.6} />
            <line x1={-mx + margin * 0.6} x2={mx - margin * 0.6} y1={riseBand.ref} y2={riseBand.ref} stroke="#047857" strokeWidth={0.7} strokeDasharray="1.8 1.2" />
          </g>
        ) : null}
        </g>

        {/* 상품 가장자리(실선): 빨간 빗금까지가 상품이라는 걸 보여준다 */}
        <path d={prodOutline} fill="none" stroke="#262626" strokeWidth={1.2} strokeLinejoin="round" mask={`url(#${uid}-out-prod)`} />
        </g>

        {/* 부위별 차이 치수선 */}
        <g key={`labels-${play}`} className="fm-diff-in">
        {/* 내 기준 옷 치수선(초록 점선): 상품 치수선과 나란히 놓여 길이 차이가 보인다 */}
        {labels
          ? changed.map((d) => {
              const m = refDims[d.part];
              return m ? (
                <line key={`r-${d.part}`} x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke="#047857" strokeWidth={0.6} strokeDasharray="1.4 0.9" />
              ) : null;
            })
          : null}
        {labels
          ? placed.map(({ d, m, at, pw }) => {
              const color = toneOf(d);
              const t = textOf(d);
              return (
                <g key={d.part}>
                  <line x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke="#fff" strokeWidth={1.4} strokeOpacity={0.8} />
                  <line x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke={color} strokeWidth={0.7} />
                  <circle cx={m.a[0]} cy={m.a[1]} r={0.8} fill={color} />
                  <circle cx={m.b[0]} cy={m.b[1]} r={0.8} fill={color} />
                  <rect x={at[0] - pw / 2} y={at[1] - ph / 2} width={pw} height={ph} rx={ph / 2} fill={color} />
                  <text x={at[0]} y={at[1] + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={700} fill="#fff">
                    {t}
                  </text>
                </g>
              );
            })
          : null}
        </g>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-neutral-500">
        <label className="flex min-w-[9rem] flex-1 items-center gap-2">
          <span className="shrink-0">트레이싱지</span>
          <input type="range" min={0} max={80} value={paper} onChange={(e) => setPaper(Number(e.target.value))} className="min-w-0 flex-1 accent-emerald-600" />
        </label>
        <button
          type="button"
          onClick={() => {
            setOwnShape(!ownShape);
            setPlay(play + 1);
          }}
          className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5"
        >
          {ownShape ? "실측만 보기" : "내 옷 모양"}
        </button>
        <button type="button" onClick={() => setPlay(play + 1)} className="shrink-0 rounded-full border border-emerald-600 px-2 py-0.5 font-semibold text-emerald-700">
          다시 겹치기
        </button>
        {photo ? (
          <button type="button" onClick={() => setUsePhoto(!usePhoto)} className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5">
            {usePhoto ? "그림" : "사진"}
          </button>
        ) : null}
        <button type="button" onClick={() => setLabels(!labels)} className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5">
          표시 {labels ? "끄기" : "켜기"}
        </button>
      </div>
      {hatch ? (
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
      {showZooms && labels && !zooms.length && comparable.length ? (
        <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
          <span className="font-semibold text-neutral-700">차이 나는 곳 크게 보기</span> · 비교한 부위가 모두 1cm 이내라 크게 볼 곳이 없어요.
        </p>
      ) : null}
      {showZooms && labels && zooms.length ? (
        <div className="mt-3">
          <p className="text-xs font-semibold text-neutral-700">차이 나는 곳 크게 보기</p>
          <div className="mt-1.5 space-y-2">
            {zooms.map(({ d, text, sub, meaning, box }) => {
              const color = toneOf(d);
              return (
                <div key={d.part} className="flex items-center gap-2 rounded-lg border border-neutral-200 p-2">
                  {/* 차이 나는 자리만 잘라 보여주는 작은 그림 */}
                  <svg viewBox={box.join(" ")} className="h-16 w-16 shrink-0 rounded-md border-2 bg-white" style={{ borderColor: color }} aria-hidden>
                    <use href={`#${uid}-scene`} />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs">
                      <span className="font-bold" style={{ color }}>
                        {text}
                      </span>
                      {sub ? <span className="ml-1 text-neutral-400">{sub}</span> : null}
                    </p>
                    <DiffRuler reference={d.reference as number} target={d.target as number} color={color} />
                    {meaning ? <p className="text-[11px] text-neutral-600">→ {meaning}</p> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {labels ? (
        <p className="mt-1.5 text-xs text-neutral-700">
          {changed.length ? null : <span className="font-semibold">비교한 부위가 모두 측정 오차({PARAMS.errorMargin}cm) 안이라 비슷해요. </span>}
          {sameParts.length ? (
            <>
              <span className="text-emerald-700">거의 같은 곳({PARAMS.errorMargin}cm 이내)</span>: {sameParts.join(", ")}
            </>
          ) : null}
        </p>
      ) : null}
      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
        {pic
          ? ownShape
            ? `검은 실선은 상품, 초록 점선 안의 반투명한 종이가 내 기준 옷(트레이싱지)이에요. 기준 옷은 ${refPic ? "불러온 상품 사진 윤곽" : `${REF_SHAPE_NAME[refShapeSub]} 모양`}을 기준 옷 실측에 맞춰 그렸어요${category === "top" && !refPic ? "(소매 방향은 상품에 맞춤)" : ""}. 빗금은 두 옷의 모양 차이 전체(핏 모양 포함)예요. 실측 차이만 보려면 '실측만 보기'를 눌러 주세요.`
            : "검은 실선은 상품, 초록 점선 안의 종이가 내 기준 옷이에요. 상품 모양을 기준 옷 실측에 맞춰 늘이고 줄인 것이라, 빗금은 실측 차이만 보여줘요."
          : "진한 그림은 상품, 초록 점선은 내 기준 옷이에요. 옷 색은 종류를 보여주는 예시예요."}{" "}
        숫자는 실제 cm 차이예요.{showZooms ? " 아래 막대에서 차이 나는 부위를 크게 볼 수 있어요." : ""}
        {approx.length ? (
          <>
            {" "}
            {approx.join(", ")}
            {eunNeun(approx.at(-1) ?? "")} 비교할 수 없어 같은 크기로 그렸어요.
          </>
        ) : null}
        {pic ? <span className="mt-0.5 block">{photo?.note}</span> : null}
      </p>
    </div>
  );
}
