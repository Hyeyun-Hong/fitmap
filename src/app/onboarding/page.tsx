import type { Metadata } from "next";
import { Suspense } from "react";
import OnboardingView from "./OnboardingView";

export const metadata: Metadata = { title: "서비스 소개 · FIT MAP" };

export default function OnboardingPage() {
  // OnboardingView가 주소의 ?step=을 읽어서 Suspense로 감싼다
  return (
    <Suspense>
      <OnboardingView />
    </Suspense>
  );
}
