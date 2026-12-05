"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authEnabled, continueAsGuest, nextPathFromUrl, signIn } from "@/lib/auth";
import AuthShell, { inputClass, primaryButton } from "@/components/AuthShell";

export default function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 6;

  return (
    <AuthShell
      footer={
        authEnabled
          ? "기준 옷과 찜은 지금은 이 기기에 저장돼요. 로그인과 상관없이 이 기기에서 계속 볼 수 있어요."
          : "회원 서버가 아직 연결되지 않아 시연용 로그인으로 동작해요. 이 기기에 이메일만 저장하고 비밀번호는 저장하지 않아요."
      }
    >
      <form
        className="mt-10 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || busy) return;
          setBusy(true);
          setError("");
          const r = await signIn(email, password);
          setBusy(false);
          if (r.ok) router.replace(nextPathFromUrl());
          else setError(r.message);
        }}
      >
        <input type="email" inputMode="email" autoComplete="username" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        <input type="password" autoComplete="current-password" placeholder="비밀번호(6자 이상)" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        <button disabled={!valid || busy} className={primaryButton}>
          {busy ? "로그인하는 중이에요…" : "로그인"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-500">
        아직 회원이 아니신가요?{" "}
        <Link
          href="/signup"
          onClick={(e) => {
            // 온보딩에서 온 경우(?next=…)를 회원가입에도 이어 준다
            e.preventDefault();
            router.push(`/signup${window.location.search}`);
          }}
          className="font-semibold text-neutral-900 underline"
        >
          회원가입
        </Link>
      </p>

      <div className="my-6 flex items-center gap-3 text-xs text-neutral-400">
        <span className="h-px flex-1 bg-neutral-200" />
        또는
        <span className="h-px flex-1 bg-neutral-200" />
      </div>
      <button
        onClick={() => {
          continueAsGuest();
          router.replace(nextPathFromUrl());
        }}
        className="w-full rounded-xl border border-neutral-300 py-3.5 text-[15px] font-semibold"
      >
        비회원으로 둘러보기
      </button>
    </AuthShell>
  );
}
