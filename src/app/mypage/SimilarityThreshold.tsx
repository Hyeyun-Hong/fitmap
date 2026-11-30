"use client";
import { useRef, useState } from "react";
import { setMinSimilarity, useMinSimilarity } from "@/lib/storage";

/**
 * 홈 추천 기준: 홈 추천 슬라이드에 보여줄 최소 핏 유사도(%).
 * 슬라이더와 숫자 입력칸은 저장된 값 하나를 같이 쓴다. 저장·범위 맞추기는 storage.ts
 */
export default function SimilarityThreshold({ hasRef }: { hasRef: boolean }) {
  const value = useMinSimilarity();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const done = useRef(false); // Enter·Esc 뒤에 blur가 한 번 더 확정하지 않게

  const startEdit = () => {
    if (value === null) return;
    done.current = false;
    setDraft(String(value));
    setEditing(true);
  };

  const finish = (commit: boolean) => {
    if (done.current) return;
    done.current = true;
    const n = Number(draft);
    // 빈 값·숫자가 아닌 값은 저장하지 않고 이전 값으로 둔다
    if (commit && draft.trim() !== "" && Number.isFinite(n)) setMinSimilarity(n);
    setEditing(false);
  };

  return (
    <section className="rounded-2xl border border-neutral-200 p-5">
      <h2 className="text-lg font-bold">홈 추천 기준</h2>
      <p className="mt-1 text-sm text-neutral-500">설정한 핏 유사도 이상인 상품만 홈에서 추천해 드려요.</p>

      {value === null ? (
        <div className="h-[104px]" />
      ) : (
        <>
          <div className="mt-4 flex h-9 items-center text-xl font-bold">
            {editing ? (
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                autoFocus
                aria-label="홈 추천 최소 핏 유사도 직접 입력"
                value={draft}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") finish(true);
                  else if (e.key === "Escape") finish(false);
                }}
                onBlur={() => finish(true)}
                className="w-20 rounded-lg border border-neutral-900 px-2 py-0.5 text-xl font-bold outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={startEdit}
                aria-label={`현재 ${value}% 이상, 눌러서 직접 입력`}
                className="rounded-lg px-1 underline decoration-neutral-300 decoration-dashed underline-offset-4"
              >
                {value}
              </button>
            )}
            <span className="ml-0.5">% 이상</span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={value}
            onChange={(e) => setMinSimilarity(Number(e.target.value))}
            aria-label="홈 추천 최소 핏 유사도"
            aria-valuetext={`${value}% 이상`}
            className="mt-3 w-full accent-neutral-900"
          />
          <div className="flex justify-between text-xs text-neutral-400">
            <span>0%</span>
            <span>100%</span>
          </div>

          {value === 0 ? <p className="mt-3 text-xs text-neutral-500">모든 상품을 유사도 순으로 추천해 드려요.</p> : null}
          {!hasRef ? <p className="mt-1 text-xs text-neutral-400">기준 옷을 등록하면 적용돼요.</p> : null}
        </>
      )}
    </section>
  );
}
