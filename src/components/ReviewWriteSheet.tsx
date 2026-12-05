"use client";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/types/fitmap";
import { authEnabled, useAccount } from "@/lib/auth";
import { BODY_MAX, BODY_MIN, FIT_LABEL, submitMemberReview, type Fit } from "@/lib/userReviews";

/** 상품 상세 아래에서 올라오는 리뷰 쓰기 창. 회원만 쓸 수 있다 */
export default function ReviewWriteSheet({ product, open, onClose }: { product: Product; open: boolean; onClose: () => void }) {
  const account = useAccount();
  const [size, setSize] = useState<string | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const done = msg?.tone === "ok";
  const member = account?.mode === "member";
  const needSize = product.sizes.length > 0;
  const ready = !!fit && (!needSize || !!size) && body.trim().length >= BODY_MIN && !busy;

  async function submit() {
    if (!fit) return;
    setBusy(true);
    setMsg(null);
    const r = await submitMemberReview({ productId: product.id, sizeLabel: size, fit, body });
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: "리뷰를 등록했어요. 사이즈 느낌은 리뷰 요약에 바로 더해지고, 글은 편집자가 확인한 뒤 AI 요약에 들어가요." } : { tone: "err", text: r.message });
  }

  function close() {
    if (done) {
      setSize(null);
      setFit(null);
      setBody("");
      setMsg(null);
    }
    onClose();
  }

  return (
    <div className={`fixed inset-0 z-40 mx-auto max-w-md ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <button aria-label="닫기" onClick={close} className={`absolute inset-0 bg-black/40 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} />
      <section
        role="dialog"
        aria-label="리뷰 쓰기"
        className={`absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 transition-transform ${open ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">리뷰 쓰기</h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">
              {product.brandName} · {product.name}
            </p>
          </div>
          <button onClick={close} className="text-sm text-neutral-500">
            닫기
          </button>
        </div>

        {!authEnabled ? (
          <p className="mt-5 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">회원 서버가 연결된 배포 화면에서만 리뷰를 남길 수 있어요.</p>
        ) : account === undefined ? null : !member ? (
          <div className="mt-5 space-y-3 rounded-xl bg-neutral-50 p-4 text-sm">
            <p className="text-neutral-600">리뷰는 회원만 남길 수 있어요. 로그인하면 이 상품으로 돌아와요.</p>
            <Link href={`/login?next=${encodeURIComponent(`/products/${product.id}`)}`} className="block rounded-xl bg-neutral-900 py-3 text-center font-bold text-white">
              로그인하고 리뷰 쓰기
            </Link>
          </div>
        ) : done ? (
          <div className="mt-5 space-y-3">
            <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{msg.text}</p>
            <button onClick={close} className="w-full rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white">
              확인
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {needSize ? (
              <div>
                <p className="mb-2 text-xs font-semibold text-neutral-500">산 사이즈</p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setSize(s.label)}
                      className={`rounded-full border px-3 py-1.5 text-sm ${size === s.label ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <p className="mb-2 text-xs font-semibold text-neutral-500">평소 사이즈와 비교하면</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(FIT_LABEL) as Fit[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFit(f)}
                    className={`rounded-xl border py-2.5 text-sm ${fit === f ? "border-neutral-900 bg-neutral-900 font-semibold text-white" : "border-neutral-200"}`}
                  >
                    {FIT_LABEL[f]}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-2 flex justify-between text-xs font-semibold text-neutral-500">
                <span>착용 후기</span>
                <span className="font-normal">
                  {body.trim().length} / {BODY_MAX}자
                </span>
              </span>
              <textarea
                value={body}
                maxLength={BODY_MAX}
                rows={5}
                onChange={(e) => setBody(e.target.value)}
                placeholder="어깨·기장·허리처럼 어디가 어땠는지, 소재나 신축성은 어땠는지 적어 주세요."
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
              />
              <span className="mt-1 block text-[11px] leading-relaxed text-neutral-400">
                {BODY_MIN}자 이상 써 주세요. 이름·연락처 같은 개인 정보는 쓰지 마세요. 상품당 한 번만 남길 수 있어요.
              </span>
            </label>

            {msg ? <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{msg.text}</p> : null}

            <button onClick={submit} disabled={!ready} className="w-full rounded-xl bg-neutral-900 py-3.5 text-sm font-bold text-white disabled:opacity-40">
              {busy ? "등록하는 중이에요…" : "리뷰 등록"}
            </button>
            <p className="text-[11px] leading-relaxed text-neutral-400">
              사이즈 느낌은 리뷰 요약의 개수에 바로 더해져요. 글은 편집자가 확인한 뒤 AI 리뷰 요약에 반영돼요.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
