"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { continueAsGuest, loginDemo } from "@/lib/storage";
import { LogoMark } from "@/components/Logo";

// 발표 시연용 로그인. 서버 인증 없이 이 기기에 이메일만 남기고, 비밀번호는 저장하지 않는다.
export default function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 4;

  return (
    <main className="flex flex-1 flex-col px-6 pb-8 pt-10">
      <div className="flex flex-col items-center text-center">
        <LogoMark size={64} />
        <h1 className="mt-4 text-xl font-black tracking-[0.25em]">FIT MAP</h1>
        <p className="mt-2 text-sm text-neutral-500">
          만족했던 옷 한 벌이면
          <br />
          다른 브랜드 옷의 핏도 가늠할 수 있어요
        </p>
      </div>

      <form
        className="mt-10 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          loginDemo(email);
          router.replace("/");
        }}
      >
        <input
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder="이메일"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-neutral-200 px-4 py-3 text-[15px]"
        />
        <input
          type="password"
          autoComplete="current-password"
          placeholder="비밀번호"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-neutral-200 px-4 py-3 text-[15px]"
        />
        <button disabled={!valid} className="w-full rounded-xl bg-neutral-900 py-3.5 text-[15px] font-bold text-white disabled:opacity-30">
          로그인
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-neutral-400">
        <span className="h-px flex-1 bg-neutral-200" />
        또는
        <span className="h-px flex-1 bg-neutral-200" />
      </div>
      <button
        onClick={() => {
          continueAsGuest();
          router.replace("/");
        }}
        className="w-full rounded-xl border border-neutral-300 py-3.5 text-[15px] font-semibold"
      >
        비회원으로 둘러보기
      </button>

      <p className="mt-auto pt-10 text-center text-[11px] leading-relaxed text-neutral-400">
        발표 시연용 로그인이에요. 실제 계정은 만들지 않고 이 기기에 이메일만 저장해요.
        <br />
        비밀번호는 저장하지 않아요. 기준 옷과 찜은 로그인 여부와 상관없이 이 기기에 남아요.
      </p>
    </main>
  );
}
