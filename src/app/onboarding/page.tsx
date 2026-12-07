import type { Metadata } from "next";
import OnboardingView from "./OnboardingView";

export const metadata: Metadata = { title: "서비스 소개 · FIT MAP" };

export default function OnboardingPage() {
  return <OnboardingView />;
}
