"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authEnabled, signUp, nextPathFromUrl, PASSWORD_RULES, passwordOk } from "@/lib/auth";
import AuthShell, { inputClass, primaryButton } from "@/components/AuthShell";

export default function SignupView() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  // 온보딩에서 온 경우(?next=/register)를 로그인에도 이어 준다
  const toLogin = (e: React.MouseEvent) => {
    e.preventDefault();
    router.push(`/login${window.location.search}`);
  };

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const pwOk = passwordOk(password);
  const hint = /\s/.test(password) ? "비밀번호에는 띄어쓰기를 넣을 수 없어요." : confirm && confirm !== password ? "비밀번호가 서로 달라요." : "";
  const valid = nickname.trim().length >= 1 && nickname.trim().length <= 12 && emailOk && pwOk && confirm === password;

  if (sentTo) {
    return (
      <AuthShell title="거의 다 됐어요">
        <div className="mt-10 space-y-4 text-center">
          <p className="text-[15px] leading-relaxed">
            <b>{sentTo}</b>로 가입 인증 메일을 보냈어요.
            <br />
            메일의 링크를 누른 뒤 로그인해 주세요.
          </p>
          <p className="text-xs text-neutral-400">메일이 안 보이면 스팸함도 확인해 주세요.</p>
          <Link href="/login" onClick={toLogin} className={`block ${primaryButton}`}>
            로그인하러 가기
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="회원가입하고 내 핏 기준을 만들어 보세요"
      footer={authEnabled ? "가입하면 이메일과 닉네임만 저장해요. 기준 옷과 찜은 지금은 이 기기에 저장돼요." : "회원 서버가 아직 연결되지 않아 시연용으로 동작해요. 실제 계정은 만들지 않아요."}
    >
      <form
        className="mt-10 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || busy) return;
          setBusy(true);
          setError("");
          const r = await signUp(email, password, nickname);
          setBusy(false);
          if (!r.ok) setError(r.message);
          else if (r.needsConfirm) setSentTo(email.trim());
          else router.replace(nextPathFromUrl());
        }}
      >
        <input autoComplete="nickname" maxLength={12} placeholder="닉네임(12자 이내)" value={nickname} onChange={(e) => setNickname(e.target.value)} className={inputClass} />
        <input type="email" inputMode="email" autoComplete="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        <input type="password" autoComplete="new-password" placeholder="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} aria-describedby="pw-rules" />
        <ul id="pw-rules" className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-xs" aria-label="비밀번호 조건">
          {PASSWORD_RULES.map((r) => {
            const met = r.test(password);
            return (
              <li key={r.label} className={met ? "font-semibold text-emerald-600" : "text-neutral-400"}>
                {met ? "✓" : "·"} {r.label}
              </li>
            );
          })}
        </ul>
        <input type="password" autoComplete="new-password" placeholder="비밀번호 확인" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        {hint || error ? <p className="text-sm text-rose-600">{error || hint}</p> : null}
        <button disabled={!valid || busy} className={primaryButton}>
          {busy ? "가입하는 중이에요…" : "가입하기"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-500">
        이미 회원이신가요?{" "}
        <Link href="/login" onClick={toLogin} className="font-semibold text-neutral-900 underline">
          로그인
        </Link>
      </p>
    </AuthShell>
  );
}
