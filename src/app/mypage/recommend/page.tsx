"use client";
import Header from "@/components/Header";
import { useReferences } from "@/lib/storage";
import SimilarityThreshold from "../SimilarityThreshold";

/** 홈 추천 기준: 홈 추천 슬라이드의 최소 핏 유사도 설정 */
export default function RecommendSettingPage() {
  const refs = useReferences();
  return (
    <main className="flex-1">
      <Header title="홈 추천 기준" back="/mypage" />
      <div className="px-5 pb-6 pt-2">
        <SimilarityThreshold hasRef={(refs ?? []).length > 0} />
      </div>
    </main>
  );
}
