import type { PartDiff } from "@/types/fitmap";

/**
 * 부위별 차이. 가운데 세로선이 "내 기준 옷"이고, 상품이 기준 옷보다 큰지(오른쪽)·작은지(왼쪽)를 막대로 보여준다.
 * 숫자는 fit.ts가 계산한 PartDiff를 그대로 쓴다.
 */
const MAX = 6; // 막대가 끝까지 차는 차이(cm). 넘으면 화살표로 표시
const TICKS = [-6, -3, 0, 3, 6];

const tone = (d: PartDiff) =>
  d.status === "same"
    ? { bar: "bg-emerald-500", text: "text-emerald-700" }
    : d.status === "slightly_larger" || d.status === "slightly_smaller"
      ? { bar: "bg-amber-400", text: "text-amber-700" }
      : { bar: "bg-rose-500", text: "text-rose-600" };

function verdict(d: PartDiff): string {
  if (d.status === "missing") return "비교 불가 · 실측 없음";
  if (d.status === "basis_mismatch") return "비교 불가 · 재는 방법 다름";
  if (d.status === "same") return "거의 같아요";
  const v = Math.abs(d.diff as number);
  return (d.diff as number) > 0 ? `${v}cm 커요` : `${v}cm 작아요`;
}

const pos = (cm: number) => 50 + (Math.max(-MAX, Math.min(MAX, cm)) / MAX) * 50; // 막대 안의 위치(%)

export default function DiffList({ diffs }: { diffs: PartDiff[] }) {
  return (
    <div>
      {/* 눈금: 가운데가 기준 옷 */}
      <div className="mb-1 grid grid-cols-[4.5rem_1fr] items-end gap-2">
        <span />
        <div className="relative h-8">
          <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
            내 기준 옷
          </span>
          {TICKS.map((t) => (
            <span key={t} className="absolute bottom-0 -translate-x-1/2 text-[10px] text-neutral-400" style={{ left: `${pos(t)}%` }}>
              {t === 0 ? "0" : `${t > 0 ? "+" : "−"}${Math.abs(t)}`}
            </span>
          ))}
        </div>
      </div>

      <ul className="space-y-3">
        {diffs.map((d) => {
          const ok = d.diff !== null;
          const c = tone(d);
          const diff = (d.diff as number) ?? 0;
          const end = pos(diff);
          const over = Math.abs(diff) > MAX;
          return (
            <li key={d.part} className="grid grid-cols-[4.5rem_1fr] items-center gap-2">
              <span className="text-sm font-semibold leading-tight">{d.label}</span>
              <div>
                <div className="relative h-3 rounded-full bg-neutral-100">
                  {/* ±3cm 보조선 */}
                  <span className="absolute top-0 h-3 w-px bg-neutral-200" style={{ left: `${pos(-3)}%` }} />
                  <span className="absolute top-0 h-3 w-px bg-neutral-200" style={{ left: `${pos(3)}%` }} />
                  {ok ? (
                    <>
                      <span
                        className={`absolute top-0 h-3 ${c.bar} ${diff >= 0 ? "rounded-r-full" : "rounded-l-full"}`}
                        style={diff >= 0 ? { left: "50%", width: `${Math.max(end - 50, 1.2)}%` } : { left: `${end}%`, width: `${Math.max(50 - end, 1.2)}%` }}
                      />
                      {over ? (
                        <span className={`absolute -top-[3px] text-[11px] font-bold ${c.text}`} style={diff > 0 ? { right: "-2px" } : { left: "-2px" }}>
                          {diff > 0 ? "›" : "‹"}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                  {/* 기준 옷 = 가운데 */}
                  <span className="absolute -top-0.5 left-1/2 h-4 w-0.5 -translate-x-1/2 rounded bg-emerald-700" />
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] text-neutral-400">
                    {ok ? `기준 ${d.reference} → 상품 ${d.target}` : " "}
                  </span>
                  <span className={`shrink-0 text-xs font-semibold ${ok ? c.text : "text-neutral-400"}`}>{verdict(d)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex justify-between text-[11px] text-neutral-400">
        <span>← 상품이 더 작아요</span>
        <span>상품이 더 커요 →</span>
      </div>
    </div>
  );
}
