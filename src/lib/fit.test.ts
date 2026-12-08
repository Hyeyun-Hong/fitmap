// 실행: npx tsx --test src/lib/fit.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS, compareProduct, compareSize, describeDiff, normalize, partScore, similarityGrade, statusOf, zeroPointOf } from "./fit";
import { fallbackOpinion } from "./prompts";
import type { Product, ReferenceGarment } from "../types/fitmap";
import products from "../../data/products.sample.json";

const jeans = (products as Product[]).find((p) => p.id === "P002")!;
const cardigan = (products as Product[]).find((p) => p.id === "P001")!;

const refJeans: ReferenceGarment = {
  id: "R1",
  name: "내가 만족한 청바지",
  category: "bottom",
  subCategory: "denim",
  size: "30",
  measurements: { waist: 42, thigh: 34, rise: 26.5, hem: 25, length: 107 },
  inputMethod: "manual",
  isPrimary: true,
  createdAt: "2026-11-25",
};

test("둘레는 ÷2 해서 단면으로 바꾼다", () => {
  assert.deepEqual(normalize("waist", 84, { waist: "circumference" }), { value: 42, basis: "flat" });
  assert.deepEqual(normalize("waist", 42), { value: 42, basis: "flat" });
});

test("값이 같으면 유사도 100, 상태 same", () => {
  const r = compareSize(
    "top",
    { measurements: { shoulder: 50, chest: 60, length: 70, sleeve: 60 } },
    { label: "M", measurements: { shoulder: 50, chest: 60, length: 70, sleeve: 60 } },
  );
  assert.equal(r.similarity, 100);
  assert.ok(r.diffs.every((d) => d.status === "same"));
});

test("총장과 인심은 서로 비교하지 않는다", () => {
  const r = compareSize(
    "bottom",
    { measurements: { waist: 42, thigh: 34, length: 107 } },
    { label: "30", measurements: { waist: 42, thigh: 34, length: 80 }, basis: { length: "inseam" } },
  );
  const len = r.diffs.find((d) => d.part === "length")!;
  assert.equal(len.status, "basis_mismatch");
  assert.equal(len.diff, null);
  assert.equal(r.comparableCount, 2);
  assert.equal(r.similarity, 100);
});

test("비교 항목이 2개 미만이면 유사도를 계산하지 않는다", () => {
  const r = compareSize("top", { measurements: { chest: 60 } }, { label: "M", measurements: { chest: 61, shoulder: 50 } });
  assert.equal(r.comparableCount, 1);
  assert.equal(r.similarity, null);
});

test("샘플 청바지: 기준 옷과 가장 가까운 M을 추천한다", () => {
  const result = compareProduct(refJeans, jeans);
  assert.equal(result.recommendedSize, "M");
  const m = result.bySize.find((s) => s.sizeLabel === "M")!;
  assert.equal(m.diffs.find((d) => d.part === "thigh")!.diff, 0.3);
  assert.equal(describeDiff(m.diffs.find((d) => d.part === "waist")!), "거의 같음 (오차 범위)");
  assert.ok((m.similarity as number) >= 95);
});

test("둘레로 입력한 기준 옷도 같은 결과", () => {
  const refCirc: ReferenceGarment = {
    ...refJeans,
    id: "R2",
    measurements: { ...refJeans.measurements, waist: 84 },
    measurementBasis: { waist: "circumference" },
  };
  assert.equal(compareProduct(refCirc, jeans).recommendedSize, "M");
});

test("상의 기준 옷으로 하의를 비교하면 경고만 낸다", () => {
  const refTop: ReferenceGarment = { ...refJeans, id: "R3", category: "top", subCategory: "knit", measurements: { chest: 60, shoulder: 52 } };
  const result = compareProduct(refTop, jeans);
  assert.equal(result.bySize.length, 0);
  assert.equal(result.recommendedSize, null);
  assert.equal(result.warnings.length, 1);
});

test("아우터와 일반 상의를 비교하면 경고를 붙인다", () => {
  const refOuter: ReferenceGarment = {
    ...refJeans,
    id: "R4",
    category: "top",
    subCategory: "outer",
    measurements: { shoulder: 53.5, chest: 62, length: 64, sleeve: 60.7 },
  };
  const result = compareProduct(refOuter, cardigan);
  assert.equal(result.recommendedSize, "M");
  assert.ok(result.warnings.some((w) => w.includes("아우터")));
});

test("API가 없을 때 고정 문장을 만든다", () => {
  const op = fallbackOpinion(compareProduct(refJeans, jeans));
  assert.equal(op.fallback, true);
  assert.equal(op.recommendedSize, "M");
  assert.ok(op.headline.startsWith("M 사이즈 유사도"));
});

// ---------- 오차 구간 약한 감점 + 사이즈 간격 기준 0점 ----------
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-3, `${a} ≈ ${b}`);

test("0점 기준 = 오차 + 사이즈 3칸", () => {
  assert.equal(zeroPointOf("top", "shoulder"), 8); // 2 + 3 × 2
  assert.equal(zeroPointOf("top", "chest"), 9.5); // 2 + 3 × 2.5
  assert.equal(zeroPointOf("bottom", "hem"), 3.5); // 2 + 3 × 0.5
});

test("항목 점수: 어깨(z = 7)", () => {
  assert.equal(partScore("top", "shoulder", 0), 1);
  near(partScore("top", "shoulder", 2), 1 - 1 / 7); // 0.857
  near(partScore("top", "shoulder", -2), 1 - 1 / 7); // 작아도 같은 감점
  near(partScore("top", "shoulder", 4), 1 - 3 / 7); // 0.571
  assert.equal(partScore("top", "shoulder", 8), 0);
  assert.equal(partScore("top", "shoulder", 12), 0);
});

test("항목 점수: 가슴(z = 8.5)", () => {
  near(partScore("top", "chest", 2), 1 - 1 / 8.5); // 0.882
});

test("상태: 오차 이내 same, 오차 + 한 칸 이내 slightly, 넘으면 larger", () => {
  assert.equal(statusOf(2, "shoulder", "top"), "same");
  assert.equal(statusOf(3.5, "shoulder", "top"), "slightly_larger");
  assert.equal(statusOf(-3.5, "shoulder", "top"), "slightly_smaller");
  assert.equal(statusOf(4.5, "shoulder", "top"), "larger");
  assert.equal(statusOf(-4.5, "shoulder", "top"), "smaller");
});

test("차이 문구: 오차 범위와 약간", () => {
  const r = compareSize(
    "top",
    { measurements: { shoulder: 50, chest: 60 } },
    { label: "M", measurements: { shoulder: 52, chest: 63.5 } },
  );
  assert.equal(describeDiff(r.diffs.find((d) => d.part === "shoulder")!), "거의 같음 (오차 범위)");
  assert.equal(describeDiff(r.diffs.find((d) => d.part === "chest")!), "3.5cm 약간 큼");
});

test("유사도 = 가중평균 × 100 반올림", () => {
  // 어깨 2cm(0.857) · 가슴 0cm(1), 가중치 0.3 · 0.3 → 92.86 → 93
  const r = compareSize(
    "top",
    { measurements: { shoulder: 50, chest: 60 } },
    { label: "M", measurements: { shoulder: 52, chest: 60 } },
  );
  assert.equal(r.similarity, 93);
});

test("둘레 값은 ÷2 한 뒤 점수를 매긴다", () => {
  // 허리 둘레 88 → 단면 44, 기준 42 → 차이 2(오차 범위)
  const r = compareSize(
    "bottom",
    { measurements: { waist: 42, thigh: 34 } },
    { label: "30", measurements: { waist: 88, thigh: 34 }, basis: { waist: "circumference" } },
  );
  const waist = r.diffs.find((d) => d.part === "waist")!;
  assert.equal(waist.target, 44);
  assert.equal(waist.diff, 2);
  assert.equal(waist.status, "same");
  // 허리 z = 1 + 6 = 7 → 1 − 1/7, 허벅지 1 → (0.3 × 0.857 + 0.25 × 1) / 0.55 = 92.2 → 92
  assert.equal(r.similarity, 92);
});

const topProduct = (sizes: { label: string; shoulder: number; chest: number }[]): Product => ({
  ...cardigan,
  id: "DUMMY-T1",
  subCategory: "knit",
  sizes: sizes.map((s) => ({ label: s.label, measurements: { shoulder: s.shoulder, chest: s.chest } })),
});
const refTop: ReferenceGarment = {
  ...refJeans,
  id: "R5",
  category: "top",
  subCategory: "knit",
  measurements: { shoulder: 50, chest: 60 },
};

test("closeSizes: 1·2위 점수 차이가 closeGap 이내면 포함", () => {
  // M 100점, L: 어깨 2 · 가슴 2 → (0.857 + 0.882) / 2 = 87 → 13점 차이 → 제외
  // L2: 어깨 0 · 가슴 2 → (1 + 0.882) / 2 = 94 → 6점 차이 → 포함
  const r = compareProduct(
    refTop,
    topProduct([
      { label: "M", shoulder: 50, chest: 60 },
      { label: "L", shoulder: 52, chest: 62 },
      { label: "L2", shoulder: 50, chest: 62 },
    ]),
  );
  assert.equal(r.recommendedSize, "M");
  assert.equal(r.bySize.find((s) => s.sizeLabel === "L2")!.similarity, 100 - PARAMS.closeGap);
  assert.deepEqual(r.closeSizes, ["L2"]);
});

test("closeSizes: 점수 차이가 closeGap을 넘으면 빈 배열", () => {
  const r = compareProduct(
    refTop,
    topProduct([
      { label: "M", shoulder: 50, chest: 60 },
      { label: "L", shoulder: 52, chest: 62 },
    ]),
  );
  assert.equal(r.bySize.find((s) => s.sizeLabel === "L")!.similarity, 87);
  assert.deepEqual(r.closeSizes, []);
});

test("similarityGrade 경계값", () => {
  assert.equal(similarityGrade(85), "매우 비슷");
  assert.equal(similarityGrade(84), "비슷");
  assert.equal(similarityGrade(60), "비슷");
  assert.equal(similarityGrade(59), "차이 있음");
  assert.equal(similarityGrade(null), null);
});

test("비교 항목이 2개 미만이면 유사도 null, 추천 사이즈도 없음", () => {
  const r = compareProduct({ ...refTop, measurements: { chest: 60 } }, topProduct([{ label: "M", shoulder: 50, chest: 60 }]));
  assert.equal(r.bySize[0].similarity, null);
  assert.equal(r.recommendedSize, null);
  assert.deepEqual(r.closeSizes, []);
});
