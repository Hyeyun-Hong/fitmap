"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ReviewSummary } from "@/types/fitmap";
import { removeEditorReview, saveEditorReview, useEditorReviews } from "@/lib/storage";
import { reloadReviewOverrides, useReviewOverrides } from "@/lib/reviewOverrides";
import ReviewCard from "@/components/ReviewCard";
import { SIZE_MAJORITY, SIZE_MIN_MENTIONS } from "@/lib/prompts";
import { FIT_LABEL, memberTotal, reloadMemberCounts, useMemberCounts, type Fit } from "@/lib/userReviews";

type Item = { id: string; label: string; published: ReviewSummary | null };
type MemberReview = { id: string; size_label: string | null; fit: Fit; body: string; created_at: string };
type Usage = { model: string; provider?: "claude" | "gemini"; input: number; output: number; usd: number | null };

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

/** AI 없이 편집자가 한 줄만 직접 쓸 때의 빈 요약 */
const blank = (productId: string): ReviewSummary => ({
  productId,
  reviewCount: null,
  oneLine: "",
  sizeFit: { overall: "언급 없음", ratio: { small: 0, true: 0, large: 0 }, byPart: [], stretch: "언급 없음" },
  materialQuality: { pros: [], cons: [] },
  cautions: [],
  confidence: "보통",
  source: { description: "편집자가 모은 리뷰를 읽고 정리한 내용", collectedAt: today() },
});

const SIZE_FEEL: ReviewSummary["sizeFit"]["overall"][] = ["언급 없음", "작게 느껴짐", "정사이즈", "크게 느껴짐", "의견 갈림"];

export default function EditorView({ items }: { items: Item[] }) {
  const local = useEditorReviews();
  const live = useReviewOverrides();
  const memberCounts = useMemberCounts();
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState(items[0]?.id ?? "");
  const [reviews, setReviews] = useState("");
  const [draft, setDraft] = useState<ReviewSummary | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [busy, setBusy] = useState<"" | "ai" | "publish" | "apply" | "members">("");
  // 모은 리뷰에 불러온 회원 리뷰 id(모두에게 적용할 때 '반영됨'으로 표시)
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string; href?: string } | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/\s+/g, "");
    return q ? items.filter((it) => (it.id + it.label).toLowerCase().replace(/\s+/g, "").includes(q)) : items;
  }, [items, query]);
  const current = items.find((it) => it.id === productId);
  // 지금 모두에게 보이는 요약: 바로 적용된 것이 있으면 그것, 없으면 배포된 데이터
  const shownNow = live?.[productId] ?? current?.published ?? null;

  const pendingMembers = memberTotal(memberCounts?.[productId]);

  const pickProduct = (id: string) => {
    setProductId(id);
    setMemberIds([]);
    setDraft(null);
    setUsage(null);
    setMsg(null);
  };

  async function loadMembers() {
    setBusy("members");
    setMsg(null);
    try {
      const res = await fetch("/api/reviews/user", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, productId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "회원 리뷰를 불러오지 못했어요.");
      const list = (data.reviews as MemberReview[]).filter((r) => !memberIds.includes(r.id));
      if (!list.length) {
        setMsg({ tone: "ok", text: "새로 불러올 회원 리뷰가 없어요." });
        return;
      }
      const lines = list.map((r) => `[FIT MAP 회원${r.size_label ? ` · ${r.size_label} 구매` : ""} · 사이즈 느낌: ${FIT_LABEL[r.fit]}] ${r.body.replace(/\s+/g, " ")}`);
      setReviews((prev) => (prev.trim() ? `${prev.trim()}\n` : "") + lines.join("\n"));
      setMemberIds((prev) => [...prev, ...list.map((r) => r.id)]);
      setMsg({ tone: "ok", text: `회원 리뷰 ${list.length}개를 모은 리뷰 아래에 붙였어요. AI로 요약한 뒤 ‘모두에게 바로 적용’하면 반영됨으로 표시돼요.` });
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "회원 리뷰를 불러오지 못했어요." });
    } finally {
      setBusy("");
    }
  }

  async function summarize() {
    setBusy("ai");
    setMsg(null);
    try {
      const res = await fetch("/api/reviews/summarize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, productId, reviews }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "요약에 실패했어요.");
      setDraft(data.summary);
      setUsage(data.usage);
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "요약에 실패했어요." });
    } finally {
      setBusy("");
    }
  }

  async function publish() {
    if (!draft) return;
    setBusy("publish");
    setMsg(null);
    try {
      const res = await fetch("/api/reviews/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, review: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "공개 반영에 실패했어요.");
      setMsg({ tone: "ok", text: "데이터 파일 기록 PR을 올렸어요. 병합하면 다음 배포부터 원래 데이터로 남아요.", href: data.prUrl ?? undefined });
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "공개 반영에 실패했어요." });
    } finally {
      setBusy("");
    }
  }

  async function applyAll() {
    if (!draft) return;
    setBusy("apply");
    setMsg(null);
    try {
      const res = await fetch("/api/reviews/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, review: { ...draft, oneLine: draft.oneLine?.trim() }, userReviewIds: memberIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "적용에 실패했어요.");
      removeEditorReview(productId);
      setMemberIds([]);
      await Promise.all([reloadReviewOverrides(), reloadMemberCounts()]);
      setMsg({
        tone: data.warning ? "err" : "ok",
        text:
          data.warning ??
          `모두에게 바로 적용했어요${data.included ? `(회원 리뷰 ${data.included}개 반영됨)` : ""}. 다른 사람은 상품 페이지를 새로 열면 보여요.`,
      });
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "적용에 실패했어요." });
    } finally {
      setBusy("");
    }
  }

  async function revertAll(id: string) {
    setMsg(null);
    const res = await fetch("/api/reviews/apply", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password, productId: id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setMsg({ tone: "err", text: data.error ?? "되돌리기에 실패했어요." });
    else {
      await reloadReviewOverrides();
      setMsg({ tone: "ok", text: "원래 요약으로 되돌렸어요." });
    }
  }

  const ready = !!draft && (draft.oneLine ?? "").trim().length > 0;
  const appliedIds = Object.keys(local ?? {});

  return (
    <div className="space-y-5 px-5 pb-10 pt-2">
      <p className="text-sm text-neutral-500">
        상품을 고르고 요약을 직접 쓰거나, 모은 리뷰를 붙여 넣어 AI로 요약해요. 확인하고 고친 뒤 ‘모두에게 바로 적용’을 누르면 바로 반영돼요.
      </p>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-neutral-500">편집자 비밀번호</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
          autoComplete="off"
        />
      </label>

      <div className="space-y-1">
        <span className="text-xs font-semibold text-neutral-500">상품</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="브랜드·상품명·ID로 찾기"
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
        />
        <select
          value={productId}
          onChange={(e) => pickProduct(e.target.value)}
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
        >
          {(shown.some((it) => it.id === productId) || !current ? shown : [current, ...shown]).map((it) => (
            <option key={it.id} value={it.id}>
              {it.id} · {it.label}
              {local?.[it.id] ? " (이 기기 미리 보기)" : live?.[it.id] ? " (바로 적용됨)" : it.published ? " (요약 있음)" : ""}
            </option>
          ))}
        </select>
        {shownNow?.oneLine ? (
          <p className="rounded-lg bg-neutral-50 p-2 text-xs text-neutral-500">
            지금 모두에게 보이는 요약{live?.[productId] ? "(바로 적용됨)" : ""}: {shownNow.oneLine}
          </p>
        ) : null}
      </div>

      <label className="block space-y-1">
        <span className="flex justify-between text-xs font-semibold text-neutral-500">
          <span>모은 리뷰</span>
          <span className="font-normal">{reviews.length.toLocaleString()} / 30,000자</span>
        </span>
        <textarea
          value={reviews}
          onChange={(e) => setReviews(e.target.value)}
          rows={8}
          placeholder="무신사·공식몰 등에서 모은 리뷰를 그대로 붙여 넣어 주세요. 한 줄에 하나씩이면 더 좋아요."
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
        />
      </label>

      <div className="flex items-center justify-between gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
        <span>
          아직 요약에 안 들어간 회원 리뷰 {pendingMembers}개
          {memberIds.length ? ` · ${memberIds.length}개 불러옴` : ""}
        </span>
        <button
          onClick={loadMembers}
          disabled={busy !== "" || !password || pendingMembers === 0}
          className="shrink-0 rounded-md border border-neutral-300 bg-white px-2.5 py-1 font-semibold disabled:opacity-40"
        >
          {busy === "members" ? "불러오는 중…" : "불러오기"}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={summarize}
          disabled={busy !== "" || !password || reviews.trim().length < 20}
          className="flex-1 rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white disabled:opacity-40"
        >
          {busy === "ai" ? "요약하는 중이에요…" : "AI로 요약하기"}
        </button>
        <button
          onClick={() => {
            const base = local?.[productId] ?? shownNow;
            setDraft(base ? { ...base, source: blank(productId).source } : blank(productId));
            setUsage(null);
          }}
          className="rounded-xl border border-neutral-200 px-3 text-sm"
        >
          직접 쓰기
        </button>
      </div>
      {usage ? (
        <p className="text-[11px] text-neutral-400">
          {usage.model} · 입력 {usage.input.toLocaleString()} · 출력 {usage.output.toLocaleString()} 토큰
          {usage.usd !== null
            ? ` · 약 $${usage.usd.toFixed(4)} (${Math.max(1, Math.round(usage.usd * 1450))}원 안팎)`
            : usage.provider === "gemini"
              ? " · 무료 등급(0원)"
              : ""}
        </p>
      ) : null}

      {msg ? (
        <p className={`rounded-lg p-3 text-sm ${msg.tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
          {msg.text}{" "}
          {msg.href ? (
            <a href={msg.href} target="_blank" rel="noreferrer" className="underline">
              PR 보기
            </a>
          ) : null}
        </p>
      ) : null}

      {draft ? (
        <section className="space-y-3 rounded-xl bg-neutral-50 p-4">
          <h2 className="text-sm font-bold">확인하고 고치기</h2>
          <label className="block space-y-1">
            <span className="flex justify-between text-xs font-semibold text-neutral-500">
              <span>한두 줄 요약</span>
              <span className="font-normal">{(draft.oneLine ?? "").length} / 160자</span>
            </span>
            <textarea
              value={draft.oneLine ?? ""}
              maxLength={160}
              rows={3}
              onChange={(e) => setDraft({ ...draft, oneLine: e.target.value })}
              className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-xs font-semibold text-neutral-500">사이즈 느낌</span>
            <select
              value={draft.sizeFit.overall}
              onChange={(e) =>
                setDraft({ ...draft, sizeFit: { ...draft.sizeFit, overall: e.target.value as ReviewSummary["sizeFit"]["overall"] } })
              }
              className="rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-sm"
            >
              {SIZE_FEEL.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            AI 요약은 사이즈를 언급한 리뷰 개수로 자동으로 정해요: 한쪽이 {Math.round(SIZE_MAJORITY * 100)}% 이상이면 그쪽, 아니면 의견 갈림, 언급이 {SIZE_MIN_MENTIONS}개 미만이면 언급 없음.
            {draft.sizeFit.ratio.small + draft.sizeFit.ratio.true + draft.sizeFit.ratio.large > 0
              ? ` (이번 요약: 작아요 ${draft.sizeFit.ratio.small} · 정사이즈 ${draft.sizeFit.ratio.true} · 커요 ${draft.sizeFit.ratio.large})`
              : ""}
          </p>
          <p className="text-xs text-neutral-500">미리보기</p>
          <div className="rounded-xl bg-white">
            <ReviewCard review={draft} />
          </div>
          <button
            disabled={!ready || busy !== "" || !password}
            onClick={applyAll}
            className="w-full rounded-xl bg-neutral-900 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            {busy === "apply" ? "적용하는 중이에요…" : "모두에게 바로 적용"}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!ready}
              onClick={() => {
                saveEditorReview({ ...draft, oneLine: draft.oneLine?.trim() });
                setMsg({ tone: "ok", text: "이 브라우저에서만 미리 보이게 했어요.", href: undefined });
              }}
              className="rounded-xl border border-neutral-300 py-2.5 text-xs font-semibold disabled:opacity-40"
            >
              이 기기에서만 미리 보기
            </button>
            <button
              disabled={!ready || busy !== "" || !password}
              onClick={publish}
              className="rounded-xl border border-neutral-300 py-2.5 text-xs font-semibold disabled:opacity-40"
            >
              {busy === "publish" ? "올리는 중이에요…" : "데이터 파일에 기록(PR)"}
            </button>
          </div>
          <button
            onClick={() => navigator.clipboard?.writeText(JSON.stringify(draft, null, 1))}
            className="w-full text-center text-xs text-neutral-500 underline"
          >
            JSON 복사(팀원에게 직접 전달할 때)
          </button>
          <Link href={`/products/${productId}`} className="block text-center text-sm text-neutral-700 underline">
            상품 상세에서 확인하기
          </Link>
        </section>
      ) : null}

      {live && Object.keys(live).length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold">모두에게 바로 적용된 요약</h2>
          <ul className="divide-y divide-neutral-100 border-y border-neutral-100">
            {Object.keys(live).map((id) => (
              <li key={id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <button onClick={() => pickProduct(id)} className="truncate text-left">
                  {items.find((it) => it.id === id)?.label ?? id}
                </button>
                <button onClick={() => revertAll(id)} disabled={!password} className="shrink-0 text-xs text-rose-600 disabled:opacity-40">
                  원래대로
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-neutral-400">&apos;원래대로&apos;를 누르면 배포된 원래 요약으로 돌아가요. 비밀번호를 먼저 넣어 주세요.</p>
        </section>
      ) : null}

      {appliedIds.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold">이 기기에서만 미리 보는 요약</h2>
          <ul className="divide-y divide-neutral-100 border-y border-neutral-100">
            {appliedIds.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <button onClick={() => pickProduct(id)} className="truncate text-left">
                  {items.find((it) => it.id === id)?.label ?? id}
                </button>
                <button onClick={() => removeEditorReview(id)} className="shrink-0 text-xs text-rose-600">
                  되돌리기
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-neutral-400">이 브라우저에서만 보여요. 모두에게 보이려면 ‘모두에게 바로 적용’을 눌러 주세요.</p>
        </section>
      ) : null}
    </div>
  );
}
