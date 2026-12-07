// FIT MAP 실측 비교 계산
// 숫자(차이, 유사도, 추천 사이즈)는 전부 여기서 계산한다. AI는 이 결과를 설명만 한다.
// 아래 PARAMS 값은 팀이 정한 초기값이며 검증된 수치가 아니다. 바꿀 때는 테스트도 같이 고친다.
// 항목 점수: 측정 오차(ε)까지는 약하게(a배) 깎고, 넘으면 정상으로 깎으며, 오차 + 사이즈 k칸 차이면 0점.

import {
  BOTTOM_PARTS,
  Basis,
  Category,
  ComparisonResult,
  DEFAULT_BASIS,
  DiffStatus,
  MeasurementBasis,
  Measurements,
  PART_LABEL,
  Part,
  PartDiff,
  Product,
  ReferenceGarment,
  SizeComparison,
  TOP_PARTS,
} from "../types/fitmap";

const round1 = (n: number) => Math.round(n * 10) / 10;

export const PARAMS = {
  /** ε: 측정 오차(cm). |차이|가 이 안이면 "거의 같음"이고 감점도 약하게 한다 */
  errorMargin: 2,
  /** a: 오차 구간(0~ε) 안의 감점 강도. 1cm 차이에 a점만큼만 깎는다 */
  softRate: 0.5,
  /** 0점 기준 = 오차 + 사이즈 k칸 차이 */
  k: 3,
  /** 1위 사이즈와 점수 차이가 이 값 이내인 사이즈는 "둘 다 비슷"으로 함께 안내한다 */
  closeGap: 6,
  /** 핏 유사도 등급 경계: high 이상 "매우 비슷", mid 이상 "비슷", 그 미만 "차이 있음" */
  gradeCut: { high: 85, mid: 60 },
  /** 인접 사이즈 실측 차이 중앙값(cm, 단면 기준). 상태 구분과 0점 기준에 쓴다 */
  sizeStep: {
    top: { shoulder: 2, chest: 2.5, length: 2, sleeve: 1.5 },
    bottom: { waist: 2, thigh: 1, rise: 1, hem: 0.5, length: 1 },
  } as Record<Category, Partial<Record<Part, number>>>,
  /** 유사도 계산에 필요한 최소 비교 항목 수 */
  minComparableParts: 2,
  /** 항목별 가중치. 핏에 크게 영향 주는 항목을 높게 */
  weight: {
    top: { shoulder: 0.3, chest: 0.3, length: 0.2, sleeve: 0.2 },
    bottom: { waist: 0.3, thigh: 0.25, rise: 0.2, hem: 0.1, length: 0.15 },
  } as Record<Category, Partial<Record<Part, number>>>,
};

/**
 * 기본값: sizeStep에 없는 항목에 쓰는 사이즈 간격(cm).
 * 근거 있는 값이 아니라 임시값이다. 지금은 상의·하의 모든 항목이 sizeStep에 있어 쓰이지 않는다.
 */
const DEFAULT_SIZE_STEP = 2;

/** 항목의 사이즈 간격 s (cm). sizeStep에 없으면 DEFAULT_SIZE_STEP */
export const sizeStepOf = (category: Category, part: Part): number =>
  PARAMS.sizeStep[category][part] ?? DEFAULT_SIZE_STEP;

/** 항목 점수가 0이 되는 |차이|(cm) = ε + k × s */
export const zeroPointOf = (category: Category, part: Part): number =>
  round1(PARAMS.errorMargin + PARAMS.k * sizeStepOf(category, part));

/**
 * 항목 점수(0~1).
 * pen = a × min(d, ε) + max(0, d − ε), z = a × ε + k × s, 점수 = max(0, 1 − pen / z)
 * 오차 범위(ε) 안은 a배로 약하게 깎고, 넘는 부분은 그대로 깎는다. |차이| = ε + k × s 이면 0점.
 */
export function partScore(category: Category, part: Part, diff: number): number {
  const d = Math.abs(diff);
  const { errorMargin: e, softRate: a, k } = PARAMS;
  const pen = a * Math.min(d, e) + Math.max(0, d - e);
  const z = a * e + k * sizeStepOf(category, part);
  return Math.max(0, 1 - pen / z);
}

/** 핏 유사도 등급. 마이페이지 등급(grade.ts의 gradeOf)과는 다른 것이다 */
export type SimilarityGrade = "매우 비슷" | "비슷" | "차이 있음";

export function similarityGrade(score: number | null | undefined): SimilarityGrade | null {
  if (score === null || score === undefined) return null;
  if (score >= PARAMS.gradeCut.high) return "매우 비슷";
  if (score >= PARAMS.gradeCut.mid) return "비슷";
  return "차이 있음";
}

export const partsOf = (category: Category): Part[] =>
  category === "top" ? TOP_PARTS : BOTTOM_PARTS;

const basisOf = (part: Part, basis?: MeasurementBasis): Basis =>
  basis?.[part] ?? DEFAULT_BASIS[part];

/**
 * 측정값을 비교용으로 정규화한다.
 * 둘레는 ÷2 해서 단면으로 바꾸고, 나머지는 그대로 둔다.
 * 반환하는 basis는 "비교 가능한 기준"이다(둘레 → flat).
 */
export function normalize(
  part: Part,
  value: number | null | undefined,
  basis?: MeasurementBasis,
): { value: number | null; basis: Basis } {
  const b = basisOf(part, basis);
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { value: null, basis: b === "circumference" ? "flat" : b };
  }
  if (b === "circumference") return { value: round1(value / 2), basis: "flat" };
  return { value, basis: b };
}

/**
 * 항목 상태: |차이| ≤ ε 이면 same(오차 범위), ≤ ε + s 이면 slightly(한 사이즈 안쪽), 그 이상이면 larger/smaller
 */
export function statusOf(diff: number, part: Part, category: Category): DiffStatus {
  const a = Math.abs(diff);
  if (a <= PARAMS.errorMargin) return "same";
  if (a <= PARAMS.errorMargin + sizeStepOf(category, part)) return diff > 0 ? "slightly_larger" : "slightly_smaller";
  return diff > 0 ? "larger" : "smaller";
}

/** 기준 옷 vs 상품의 한 사이즈 비교 */
export function compareSize(
  category: Category,
  ref: { measurements: Measurements; basis?: MeasurementBasis },
  target: { label: string; measurements: Measurements; basis?: MeasurementBasis },
): SizeComparison {
  const diffs: PartDiff[] = partsOf(category).map((part) => {
    const r = normalize(part, ref.measurements[part], ref.basis);
    const t = normalize(part, target.measurements[part], target.basis);
    const label = PART_LABEL[category][part] ?? part;

    if (r.value === null || t.value === null) {
      return { part, label, reference: r.value, target: t.value, diff: null, status: "missing" };
    }
    if (r.basis !== t.basis) {
      return { part, label, reference: r.value, target: t.value, diff: null, status: "basis_mismatch" };
    }
    const diff = round1(t.value - r.value);
    return { part, label, reference: r.value, target: t.value, diff, status: statusOf(diff, part, category) };
  });

  const comparable = diffs.filter((d) => d.diff !== null);
  let similarity: number | null = null;

  if (comparable.length >= PARAMS.minComparableParts) {
    let sumW = 0;
    let sumScore = 0;
    for (const d of comparable) {
      const w = PARAMS.weight[category][d.part] ?? 0;
      sumW += w;
      sumScore += w * partScore(category, d.part, d.diff as number);
    }
    similarity = sumW > 0 ? Math.round((sumScore / sumW) * 100) : null;
  }

  return { sizeLabel: target.label, diffs, similarity, comparableCount: comparable.length };
}

/** 같은 유사도일 때 쓰는 보조 기준: 비교 가능 항목의 |차이| 합이 작은 쪽 */
const totalAbsDiff = (s: SizeComparison) =>
  s.diffs.reduce((acc, d) => acc + (d.diff === null ? 0 : Math.abs(d.diff)), 0);

/** 기준 옷 vs 상품 전체 사이즈 비교 + 추천 사이즈 */
export function compareProduct(ref: ReferenceGarment, product: Product): ComparisonResult {
  const warnings: string[] = [];

  if (ref.category !== product.category) {
    return {
      productId: product.id,
      referenceId: ref.id,
      bySize: [],
      recommendedSize: null,
      closeSizes: [],
      warnings: ["상의와 하의는 서로 비교할 수 없어요. 같은 카테고리의 기준 옷을 선택해 주세요."],
    };
  }
  if (product.sizes.length === 0) {
    return {
      productId: product.id,
      referenceId: ref.id,
      bySize: [],
      recommendedSize: null,
      closeSizes: [],
      warnings: ["이 상품은 공식 페이지에서 실측 정보를 확인하지 못했어요."],
    };
  }
  const isOuter = (s: string) => s === "outer";
  if (isOuter(ref.subCategory) !== isOuter(product.subCategory)) {
    warnings.push("아우터와 일반 상의는 입는 방식이 달라 실측이 비슷해도 착용감이 다를 수 있어요.");
  }

  const bySize = product.sizes.map((s) =>
    compareSize(
      product.category,
      { measurements: ref.measurements, basis: ref.measurementBasis },
      { label: s.label, measurements: s.measurements, basis: product.measurementBasis },
    ),
  );

  const ranked = bySize
    .filter((s) => s.similarity !== null)
    .sort((a, b) => (b.similarity as number) - (a.similarity as number) || totalAbsDiff(a) - totalAbsDiff(b));

  const recommendedSize = ranked[0]?.sizeLabel ?? null;
  // 1위와 점수 차이가 closeGap 이내인 다른 사이즈(점수 높은 순)
  const top = ranked[0]?.similarity ?? null;
  const closeSizes =
    top === null
      ? []
      : ranked.slice(1).filter((s) => top - (s.similarity as number) <= PARAMS.closeGap).map((s) => s.sizeLabel);
  if (recommendedSize === null) {
    warnings.push(`비교할 수 있는 항목이 ${PARAMS.minComparableParts}개 미만이라 유사도를 계산하지 않았어요.`);
  }
  if (bySize.some((s) => s.diffs.some((d) => d.status === "basis_mismatch"))) {
    warnings.push("측정 기준이 달라 비교에서 제외한 항목이 있어요.");
  }

  return { productId: product.id, referenceId: ref.id, bySize, recommendedSize, closeSizes, warnings };
}

/** 화면 문구용: 차이를 사람이 읽는 말로 */
export function describeDiff(d: PartDiff): string {
  switch (d.status) {
    case "missing":
      return "비교 불가 (실측 없음)";
    case "basis_mismatch":
      return "비교 불가 (측정 기준 다름)";
    case "same":
      return "거의 같음 (오차 범위)";
    case "slightly_larger":
      return `${d.diff}cm 약간 큼`;
    case "slightly_smaller":
      return `${Math.abs(d.diff as number)}cm 약간 작음`;
    case "larger":
      return `${d.diff}cm 큼`;
    case "smaller":
      return `${Math.abs(d.diff as number)}cm 작음`;
  }
}
