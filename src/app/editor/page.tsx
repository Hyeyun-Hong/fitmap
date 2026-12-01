import type { Metadata } from "next";
import Header from "@/components/Header";
import { products, getReview } from "@/lib/data";
import EditorView from "./EditorView";

export const metadata: Metadata = { title: "리뷰 편집 · FIT MAP" };

// 편집자 전용: 모은 리뷰를 붙여 넣으면 AI가 한두 줄로 요약하고, 확인 후 화면에 반영한다.
export default function EditorPage() {
  const items = products.map((p) => ({ id: p.id, label: `${p.brandName} · ${p.name}`, published: getReview(p.id) }));
  return (
    <main className="flex-1">
      <Header title="리뷰 편집" back="/settings" />
      <EditorView items={items} />
    </main>
  );
}
