"use client";
import Link from "next/link";
import Header from "@/components/Header";
import { useReferences } from "@/lib/storage";
import { CATEGORY_LABEL } from "@/lib/data";
import type { Category } from "@/types/fitmap";
import ReferenceCard from "../ReferenceCard";

/** 등록한 기준 옷 전체. 상의·하의별 대표 옷을 여기서 바꾼다 */
export default function ReferencesPage() {
  const refs = useReferences();
  return (
    <main className="flex-1">
      <Header title="내 기준 옷" back="/mypage" />
      <div className="space-y-6 px-5 pb-6 pt-2">
        <p className="text-sm text-neutral-500">상의·하의마다 대표 기준 옷 하나로 핏 유사도를 계산해요.</p>
        {refs !== null && refs.length === 0 ? (
          <Link href="/register" className="block rounded-xl border border-dashed border-neutral-300 py-8 text-center text-sm text-neutral-500">
            핏이 마음에 들었던 옷을 등록해 주세요
          </Link>
        ) : null}
        {(["top", "bottom"] as Category[]).map((c) => {
          const list = (refs ?? []).filter((r) => r.category === c);
          if (list.length === 0) return null;
          return (
            <section key={c}>
              <h2 className="mb-2 text-sm font-semibold text-neutral-500">
                {CATEGORY_LABEL[c]} <span className="text-emerald-600">{list.length}</span>
              </h2>
              <ul className="space-y-2">
                {list.map((r) => (
                  <ReferenceCard key={r.id} r={r} canSetPrimary />
                ))}
              </ul>
            </section>
          );
        })}
        {refs !== null && refs.length > 0 ? (
          <Link href="/register" className="block rounded-xl border border-neutral-300 py-3 text-center text-sm font-semibold">
            + 기준 옷 등록
          </Link>
        ) : null}
      </div>
    </main>
  );
}
