"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { hasSeenOnboarding, markSplashSeen } from "@/lib/storage";
import { getAccount } from "@/lib/auth";
import { LogoMark } from "./Logo";

/**
 * 세션당 한 번 로고를 보여준다. 이미 본 세션이면 layout.tsx 인라인 스크립트가 그리기 전에 숨긴다.
 * 처음 온 사람(로그인·비회원 선택 전)이 홈으로 들어오면 로고 → 온보딩 3장(처음 한 번) → 로그인 순서로 보낸다.
 */
export default function Splash() {
  const [gone, setGone] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // 이미 본 세션이면 CSS가 숨기고 있으니 아무것도 하지 않는다
    if (document.documentElement.dataset.splash === "seen") return;
    markSplashSeen();
    const t = setTimeout(() => {
      setGone(true);
      if (pathname === "/") getAccount().then((a) => a === null && router.replace(hasSeenOnboarding() ? "/login" : "/onboarding"));
    }, 1500);
    return () => clearTimeout(t);
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <div className="fm-splash fixed inset-0 z-50 flex flex-col items-center justify-center bg-white" aria-hidden>
      <div className="fm-splash-in flex flex-col items-center">
        <LogoMark size={84} />
        <p className="mt-4 text-2xl font-black tracking-[0.3em]">FIT MAP</p>
        <p className="mt-2 text-sm text-neutral-500">내가 만족한 옷으로 찾는 핏</p>
      </div>
    </div>
  );
}
