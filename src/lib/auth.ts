"use client";
// 회원가입·로그인 (Supabase Auth). 계정만 Supabase에 두고, 기준 옷·찜·최근 본 상품은 지금처럼 이 기기(storage.ts)에 둔다.
// NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 없으면(로컬·설정 전 미리보기) 예전 시연용 로그인으로 동작한다.
// 세션 토큰은 Supabase 라이브러리가 브라우저 localStorage("fitmap.supabase.auth")에 직접 저장한다(storage.ts 규칙의 예외).
import { useSyncExternalStore } from "react";
import type { AuthError, Session } from "@supabase/supabase-js";
import { supabaseBrowser, supabaseEnabled } from "./supabase";
import { continueAsGuest, loginDemo, logout as clearLocalAuth, useAuth as useLocalAuth, getAuth as getLocalAuth, type Auth } from "./storage";

export type { Auth };

/** 실제 회원 서버(Supabase)가 연결돼 있는지 */
export const authEnabled = supabaseEnabled;
const supabase = supabaseBrowser;

// ---------- 세션 구독 ----------
// undefined: 아직 확인 중, null: 로그인 안 함
let session: Session | null | undefined = undefined;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function start() {
  const sb = supabase();
  if (started || !sb) return;
  started = true;
  sb.auth.getSession().then(({ data }) => {
    session = data.session;
    emit();
  });
  sb.auth.onAuthStateChange((_event, s) => {
    session = s;
    emit();
  });
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  start();
  return () => listeners.delete(cb);
};

const toMember = (s: Session): Auth => {
  const email = s.user.email ?? "";
  const nick = s.user.user_metadata?.nickname;
  return { mode: "member", email, name: typeof nick === "string" && nick.trim() ? nick.trim() : email.split("@")[0] };
};

/** 회원 서버가 있을 때 이 기기에 남은 시연용 로그인 기록은 회원으로 치지 않는다 */
const guestOnly = (a: Auth | null | undefined) => (a === undefined ? undefined : a?.mode === "guest" ? a : null);

/** 로그인 상태. 확인 중이면 undefined, 로그인·비회원 선택 전이면 null */
export function useAccount(): Auth | null | undefined {
  const local = useLocalAuth();
  const s = useSyncExternalStore(
    subscribe,
    () => session,
    () => undefined,
  );
  if (!authEnabled) return local;
  if (s === undefined) return undefined;
  return s ? toMember(s) : guestOnly(local);
}

/** 한 번만 확인할 때(로고 화면에서 로그인 화면으로 보낼지 정할 때) */
export async function getAccount(): Promise<Auth | null> {
  const sb = supabase();
  if (!sb) return getLocalAuth();
  const { data } = await sb.auth.getSession();
  return data.session ? toMember(data.session) : (guestOnly(getLocalAuth()) ?? null);
}

// ---------- 가입 · 로그인 · 로그아웃 ----------

/** 회원가입 비밀번호 조건. 기존 계정 로그인에는 적용하지 않는다. */
export const PASSWORD_RULES = [
  { label: "8자 이상", test: (pw: string) => pw.length >= 8 },
  { label: "영어 소문자", test: (pw: string) => /[a-z]/.test(pw) },
  { label: "영어 대문자", test: (pw: string) => /[A-Z]/.test(pw) },
  { label: "특수기호", test: (pw: string) => /[^A-Za-z0-9\s]/.test(pw) },
] as const;
export const PASSWORD_HINT = "비밀번호는 8자 이상, 영어 소문자·대문자·특수기호를 모두 넣어 주세요.";
export const passwordOk = (pw: string) => !/\s/.test(pw) && PASSWORD_RULES.every((r) => r.test(pw));

type Result = { ok: true; needsConfirm?: boolean } | { ok: false; message: string };

function message(e: AuthError): string {
  const code = e.code ?? "";
  const m = e.message.toLowerCase();
  if (code === "invalid_credentials" || m.includes("invalid login credentials")) return "이메일이나 비밀번호가 맞지 않아요.";
  if (code === "email_not_confirmed" || m.includes("not confirmed")) return "메일함에서 가입 인증 링크를 먼저 눌러 주세요.";
  if (code === "user_already_exists" || code === "email_exists" || m.includes("already registered")) return "이미 가입된 이메일이에요. 로그인해 주세요.";
  if (code === "weak_password" || m.includes("password should")) return PASSWORD_HINT;
  if (code === "email_address_invalid" || m.includes("invalid format")) return "이메일 주소를 다시 확인해 주세요.";
  if (code.includes("rate_limit") || m.includes("rate limit")) return "요청이 많아요. 잠시 뒤 다시 시도해 주세요.";
  return "잠시 문제가 생겼어요. 다시 시도해 주세요.";
}

export async function signUp(email: string, password: string, nickname: string): Promise<Result> {
  const sb = supabase();
  if (!sb) {
    loginDemo(email, nickname);
    return { ok: true };
  }
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { nickname: nickname.trim() }, emailRedirectTo: `${window.location.origin}/login` },
  });
  if (error) return { ok: false, message: message(error) };
  // 이메일 인증을 켜 둔 상태에서 이미 가입된 주소면 오류 대신 빈 사용자가 온다
  if (data.user && data.user.identities?.length === 0) return { ok: false, message: "이미 가입된 이메일이에요. 로그인해 주세요." };
  return data.session ? { ok: true } : { ok: true, needsConfirm: true };
}

export async function signIn(email: string, password: string): Promise<Result> {
  const sb = supabase();
  if (!sb) {
    loginDemo(email);
    return { ok: true };
  }
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, message: message(error) } : { ok: true };
}

export async function signOut() {
  await supabase()?.auth.signOut();
  clearLocalAuth();
}

export { continueAsGuest };

/** 로그인·회원가입 뒤에 갈 주소(?next=/register 같은 앱 안 경로만 허용, 없으면 홈) */
export function nextPathFromUrl(): string {
  try {
    const n = new URLSearchParams(window.location.search).get("next");
    return n && n.startsWith("/") && !n.startsWith("//") ? n : "/";
  } catch {
    return "/";
  }
}
