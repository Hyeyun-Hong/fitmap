"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import { addReference, getLimits, getReferences, updateReference, useReferences } from "@/lib/storage";
import { usePlan } from "@/lib/usePlan";
import { PLANS, canAddRef, refsReadOnly } from "@/lib/grade";
import { getProduct, hasMeasurements, CATEGORY_LABEL, SUB_LABEL } from "@/lib/data";
import { partsOf } from "@/lib/fit";
import { useAccount } from "@/lib/auth";
import type { Basis, Category, MeasurementBasis, Part, ReferenceGarment, SubCategory } from "@/types/fitmap";

const PART_NAME: Record<Category, Partial<Record<Part, string>>> = {
  top: { shoulder: "어깨너비", chest: "가슴", length: "총장", sleeve: "소매" },
  bottom: { waist: "허리", thigh: "허벅지", rise: "밑위", hem: "밑단", length: "길이" },
};

const GUIDE: Record<Category, Partial<Record<Part, string>>> = {
  top: {
    shoulder: "양쪽 어깨 솔기 끝 사이",
    chest: "겨드랑이 바로 아래 가로 길이",
    length: "목 옆 어깨선에서 밑단까지",
    sleeve: "어깨 솔기에서 소매 끝까지",
  },
  bottom: {
    waist: "허리 밴드 양 끝 가로 길이",
    thigh: "가랑이 바로 아래 한쪽 다리 폭",
    rise: "가랑이에서 허리 밴드 위까지(앞)",
    hem: "밑단 한쪽 폭",
    length: "허리 위에서 밑단까지",
  },
};

const BASIS_OPTIONS: Record<Category, Partial<Record<Part, { value: Basis; label: string }[]>>> = {
  top: {
    chest: [
      { value: "flat", label: "단면" },
      { value: "circumference", label: "둘레" },
    ],
    sleeve: [
      { value: "shoulder_seam", label: "소매길이" },
      { value: "center_back", label: "화장(등 중심부터)" },
    ],
  },
  bottom: {
    waist: [
      { value: "flat", label: "단면" },
      { value: "circumference", label: "둘레" },
    ],
    thigh: [
      { value: "flat", label: "단면" },
      { value: "circumference", label: "둘레" },
    ],
    hem: [
      { value: "flat", label: "단면" },
      { value: "circumference", label: "둘레" },
    ],
    length: [
      { value: "total", label: "총장" },
      { value: "inseam", label: "인심(가랑이부터)" },
    ],
  },
};

const SUBS: Record<Category, SubCategory[]> = {
  top: ["tshirt", "shirt", "knit", "sweat", "outer"],
  bottom: ["denim", "slacks", "cotton", "jogger", "etc"],
};

// /register → 새로 등록, /register?edit=<기준 옷 id> → 같은 폼으로 수정
// ?pick=<상품 id>: /register/select에서 고른 상품. 등록·수정 모두에 붙을 수 있다
export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterRoute />
    </Suspense>
  );
}

function RegisterRoute() {
  const editId = useSearchParams().get("edit");
  const refs = useReferences();
  if (!editId) return <RegisterForm />;
  if (refs === null) return null;
  const target = refs.find((r) => r.id === editId);
  if (!target) {
    return (
      <main className="flex-1">
        <Header title="기준 옷 수정" back="/mypage" />
        <div className="px-5 py-16 text-center">
          <p className="text-sm text-neutral-500">수정할 기준 옷을 찾지 못했어요.</p>
          <Link href="/mypage" className="mt-4 inline-block rounded-lg border border-neutral-300 px-4 py-2 text-sm">
            마이페이지로 가기
          </Link>
        </div>
      </main>
    );
  }
  return <RegisterForm key={target.id} initial={target} />;
}

const toInputs = (r: ReferenceGarment) => {
  const v: Partial<Record<Part, string>> = {};
  for (const part of partsOf(r.category)) {
    const n = r.measurements[part];
    if (n !== null && n !== undefined) v[part] = String(n);
  }
  return v;
};

/**
 * 직접 올린 사진을 긴 변 480px JPEG로 줄여 data URL로 만든다.
 * 기준 옷은 이 기기 localStorage에 저장되므로 용량을 작게 유지한다(보통 30~60KB).
 */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 등록·수정 공용 폼. initial이 있으면 수정 모드 */
function RegisterForm({ initial }: { initial?: ReferenceGarment }) {
  const router = useRouter();
  const editing = Boolean(initial);
  // 상품 선택 페이지에서 고른 상품. 없으면 수정 중인 옷을 불러왔던 상품
  const pickParam = useSearchParams().get("pick");
  const pickedFromUrl = pickParam ? getProduct(pickParam) : undefined;
  const [category, setCategory] = useState<Category>(initial?.category ?? pickedFromUrl?.category ?? "top");
  const [subCategory, setSubCategory] = useState<SubCategory>(initial?.subCategory ?? "tshirt");
  const [name, setName] = useState(initial?.name ?? "");
  const [brandName, setBrandName] = useState(initial?.brandName ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [values, setValues] = useState<Partial<Record<Part, string>>>(() => (initial ? toInputs(initial) : {}));
  const [basis, setBasis] = useState<MeasurementBasis>(initial?.measurementBasis ?? {});
  const [method, setMethod] = useState<"manual" | "from_product">(initial?.inputMethod ?? "manual");
  const [sourceId, setSourceId] = useState<string | undefined>(initial?.sourceProductId);
  const [photo, setPhoto] = useState<string | undefined>(initial?.photo);
  const [photoBusy, setPhotoBusy] = useState(false);
  // 내 옷을 직접 재서 입력하기 · 직접 찍은 사진 올리기는 회원 기능. 비회원은 FIT MAP 상품에서 불러온 옷만 등록한다
  const account = useAccount();
  const guest = account !== undefined && account?.mode !== "member";
  const loginHref = `/login?next=${encodeURIComponent(initial ? `/register?edit=${initial.id}` : "/register")}`;
  const [error, setError] = useState("");
  // 요금제별 기준 의류 등록 한도(상의+하의 합계). 한도보다 많이 등록돼 있으면(핏 패스 만료·소진 등) 수정도 막는다(읽기 전용)
  const plan = usePlan();
  const refs = useReferences();
  const limit = plan?.refLimit ?? null;
  const locked = plan !== null && refs !== null && refsReadOnly(plan.compareLeft, plan.refLimit, refs);
  const full = !editing && plan !== null && refs !== null && !canAddRef(plan.compareLeft, plan.refLimit, refs);
  const readOnly = editing && locked;

  const pickCandidate = pickedFromUrl ?? (initial?.sourceProductId ? getProduct(initial.sourceProductId) : undefined);
  // 다른 카테고리이거나 실측이 없는 상품은 불러오지 않는다
  const picked = pickCandidate && pickCandidate.category === category && hasMeasurements(pickCandidate) ? pickCandidate : undefined;
  // 지금 실측을 불러온 FIT MAP 상품(사진 가져오기에 쓴다)
  const fromProduct = method === "from_product" && sourceId ? getProduct(sourceId) : undefined;
  const selectHref = `/register/select?${new URLSearchParams({ category, ...(initial ? { edit: initial.id } : {}) })}`;

  const switchCategory = (c: Category) => {
    // 수정 중에는 상의/하의를 바꾸지 않는다(대표 지정이 카테고리별이라서)
    if (editing || c === category) return;
    setCategory(c);
    setSubCategory(SUBS[c][0]);
    setValues({});
    setBasis({});
    setSourceId(undefined);
    setMethod("manual");
    setPhoto(undefined);
  };

  const loadFromProduct = (label: string) => {
    if (!picked) return;
    const s = picked.sizes.find((x) => x.label === label);
    if (!s) return;
    const v: Partial<Record<Part, string>> = {};
    for (const part of partsOf(category)) {
      const n = s.measurements[part];
      if (n !== null && n !== undefined) v[part] = String(n);
    }
    setValues(v);
    setBasis(picked.measurementBasis ?? {});
    setName(picked.name);
    setBrandName(picked.brandName);
    setSize(label);
    setSubCategory(picked.subCategory);
    setMethod("from_product");
    setSourceId(picked.id);
  };

  const save = () => {
    const measurements: Partial<Record<Part, number>> = {};
    for (const part of partsOf(category)) {
      const n = Number(values[part]);
      if (values[part] && !Number.isNaN(n) && n > 0) measurements[part] = n;
    }
    const now = getLimits(!guest);
    if (!initial && !canAddRef(now.compareLeft, now.refLimit, getReferences())) return setError("지금은 기준 옷을 새로 등록할 수 없어요.");
    if (initial && refsReadOnly(now.compareLeft, now.refLimit, getReferences())) return setError("지금은 읽기 전용이라 수정할 수 없어요.");
    if (!name.trim()) return setError("옷 이름을 적어 주세요.");
    if (guest && method !== "from_product") return setError("비회원은 FIT MAP 상품에서 불러온 옷만 등록할 수 있어요. 위에서 상품을 골라 주세요.");
    if (Object.keys(measurements).length < 2) return setError("실측을 2개 항목 이상 입력해 주세요.");
    const fields = {
      name: name.trim(),
      brandName: brandName.trim() || undefined,
      subCategory,
      size: size.trim() || undefined,
      officialUrl: initial?.officialUrl,
      measurements,
      measurementBasis: basis,
      inputMethod: method,
      sourceProductId: method === "from_product" ? sourceId : undefined,
      photo,
    };
    try {
      if (initial) {
        if (!updateReference(initial.id, fields)) return setError("수정할 기준 옷을 찾지 못했어요.");
      } else {
        addReference({ ...fields, category });
      }
    } catch {
      // 기기 저장 공간이 꽉 찼을 때(사진이 많을 때) 화면이 멈추지 않게
      return setError("이 기기에 저장할 공간이 부족해요. 사진을 빼고 다시 저장해 주세요.");
    }
    router.push("/mypage");
  };

  return (
    <main className="flex-1">
      <Header title={editing ? "기준 옷 수정" : "기준 옷 등록"} back="/mypage" />
      <div className="space-y-6 px-5 py-5">
        <p className="text-sm text-neutral-500">
          {editing
            ? "저장된 실측을 고쳐 주세요. 저장하면 비교 결과와 추천이 새 실측으로 다시 계산돼요."
            : "입어보고 핏이 마음에 들었던 옷을 등록해 주세요. 이 옷의 실측이 비교 기준이 돼요."}
        </p>

        <div>
          <div className="grid grid-cols-2 gap-2">
            {(["top", "bottom"] as Category[]).map((c) => (
              <button
                key={c}
                onClick={() => switchCategory(c)}
                disabled={editing && category !== c}
                className={`rounded-lg border py-3 text-sm font-bold disabled:text-neutral-300 ${category === c ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"}`}
              >
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          {editing ? <p className="mt-2 text-xs text-neutral-400">수정할 때는 상의/하의를 바꿀 수 없어요. 바꾸려면 새로 등록해 주세요.</p> : null}
          {(full || readOnly) && plan ? (
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              <p>
                {!plan.member
                  ? `비회원은 기준 옷을 ${limit}개까지 등록할 수 있어요.`
                  : plan.compareLeft === 0
                    ? `남은 핏 비교가 없어 기준 옷은 조회만 할 수 있어요. 등록한 옷은 지워지지 않아요.`
                    : readOnly
                      ? `기준 옷이 현재 요금제(${plan.status.plan.name}) 한도 ${limit}개보다 많아 조회만 할 수 있어요.`
                      : `현재 요금제(${plan.status.plan.name})에서는 기준 옷을 상의·하의 합쳐 ${limit}개까지 등록할 수 있어요. 지금 ${refs?.length ?? 0}개 등록돼 있어요.`}
              </p>
              {plan.member ? (
                <Link href="/mypage/grade" className="mt-1 inline-block font-semibold underline">
                  {PLANS.pass.name}/{PLANS.premium.name}으로 계속 이용하기 ›
                </Link>
              ) : (
                <Link href={loginHref} className="mt-1 inline-block font-semibold underline">
                  로그인하고 더 등록하기 ›
                </Link>
              )}
            </div>
          ) : null}
        </div>

        <section className="rounded-xl bg-neutral-50 p-4">
          <p className="text-sm font-bold">FIT MAP 상품에서 불러오기</p>
          <p className="mt-1 text-xs text-neutral-500">가지고 있는 옷이 목록에 있으면 실측이 자동으로 채워져요.</p>
          {picked ? (
            <div className="mt-3 rounded-lg border border-neutral-200 bg-white p-3">
              <p className="text-xs text-neutral-500">{picked.brandName}</p>
              <p className="text-sm font-semibold">{picked.name}</p>
              <p className="mt-3 text-xs text-neutral-500">가지고 있는 사이즈를 고르면 실측이 채워져요.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {picked.sizes.map((s) => {
                  const on = sourceId === picked.id && size === s.label;
                  return (
                    <button
                      key={s.label}
                      onClick={() => loadFromProduct(s.label)}
                      className={`rounded-full border px-3 py-1 text-xs ${on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"}`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          <Link href={selectHref} className="mt-3 block w-full rounded-lg border border-neutral-300 bg-white py-2.5 text-center text-sm font-semibold">
            {picked ? "다른 상품 선택" : "상품 선택"}
          </Link>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-sm font-bold">사진 (선택)</p>
            <p className="mt-1 text-xs text-neutral-500">
              {guest
                ? "FIT MAP 상품 사진을 가져올 수 있어요. 직접 찍은 사진은 회원만 올릴 수 있어요."
                : fromProduct?.imageUrl
                  ? "FIT MAP에 있는 상품이면 상품 사진을 가져오거나, 직접 찍은 사진을 올릴 수 있어요."
                  : "직접 찍은 사진을 올릴 수 있어요. 사진은 이 기기에만 저장돼요."}
            </p>
          </div>
          {photo ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="기준 옷 사진" className="h-20 w-20 rounded-lg border border-neutral-200 bg-neutral-50 object-contain" />
              <button type="button" onClick={() => setPhoto(undefined)} className="text-xs text-neutral-500 underline">
                사진 빼기
              </button>
            </div>
          ) : null}
          <div className={`grid gap-2 ${fromProduct?.imageUrl && !guest ? "grid-cols-2" : "grid-cols-1"}`}>
            {fromProduct?.imageUrl ? (
              <button
                type="button"
                onClick={() => setPhoto(fromProduct.imageUrl ?? undefined)}
                className={`rounded-lg border py-2.5 text-sm font-semibold ${photo === fromProduct.imageUrl ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}
              >
                FIT MAP 사진 가져오기
              </button>
            ) : null}
            {guest ? null : (
              <label className={`cursor-pointer rounded-lg border py-2.5 text-center text-sm font-semibold ${photo?.startsWith("data:") ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
                {photoBusy ? "사진 줄이는 중이에요…" : "직접 등록하기"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setPhotoBusy(true);
                    try {
                      setPhoto(await shrinkPhoto(f));
                      setError("");
                    } catch {
                      setError("사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.");
                    } finally {
                      setPhotoBusy(false);
                    }
                  }}
                />
              </label>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <p className="text-sm font-bold">옷 정보</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="옷 이름 (예: 자주 입는 흰 티)" className="w-full rounded-lg border border-neutral-200 p-3 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="브랜드 (선택)" className="rounded-lg border border-neutral-200 p-3 text-sm" />
            <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="사이즈 (예: M, 30)" className="rounded-lg border border-neutral-200 p-3 text-sm" />
          </div>
          <select value={subCategory} onChange={(e) => setSubCategory(e.target.value as SubCategory)} className="w-full rounded-lg border border-neutral-200 p-3 text-sm">
            {SUBS[category].map((s) => (
              <option key={s} value={s}>
                {SUB_LABEL[s]}
              </option>
            ))}
          </select>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-sm font-bold">실측 입력 (cm)</p>
            <p className="mt-1 text-xs text-neutral-500">
              {guest ? "FIT MAP 상품에서 불러온 실측이 그대로 들어가요." : "옷을 평평하게 펼치고 재요. 모르는 항목은 비워도 돼요."}
            </p>
          </div>
          {guest ? (
            <div className="rounded-lg bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
              <p>내 옷을 직접 재서 입력하는 건 회원 기능이에요.</p>
              <Link href={loginHref} className="mt-1 inline-block font-semibold underline">
                로그인하고 직접 입력하기 ›
              </Link>
            </div>
          ) : null}
          {partsOf(category).map((part) => {
            const opts = BASIS_OPTIONS[category][part];
            return (
              <div key={part} className="rounded-lg border border-neutral-200 p-3">
                <div className="flex items-center gap-2">
                  <label htmlFor={`m-${part}`} className="w-16 shrink-0 text-sm font-semibold">
                    {PART_NAME[category][part]}
                  </label>
                  <input
                    id={`m-${part}`}
                    inputMode="decimal"
                    value={values[part] ?? ""}
                    onChange={(e) => setValues({ ...values, [part]: e.target.value })}
                    readOnly={guest}
                    placeholder={guest ? "-" : "0.0"}
                    className="w-20 rounded-md border border-neutral-200 p-2 text-right text-sm read-only:bg-neutral-50 read-only:text-neutral-500"
                  />
                  {opts ? (
                    <select
                      value={basis[part] ?? opts[0].value}
                      onChange={(e) => setBasis({ ...basis, [part]: e.target.value as Basis })}
                      disabled={guest}
                      className="min-w-0 flex-1 rounded-md border border-neutral-200 p-2 text-xs"
                    >
                      {opts.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-neutral-400">{GUIDE[category][part]}</p>
              </div>
            );
          })}
        </section>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button onClick={save} disabled={full || readOnly} className="w-full rounded-xl bg-neutral-900 py-4 font-bold text-white disabled:bg-neutral-300">
          {editing ? "수정 완료" : "등록 완료"}
        </button>
      </div>
    </main>
  );
}
