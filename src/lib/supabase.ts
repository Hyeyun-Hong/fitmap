"use client";
// 브라우저용 Supabase 연결 하나만 만든다(회원 auth.ts · 리뷰 바로 적용 reviewOverrides.ts가 같이 쓴다).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Supabase가 연결돼 있는지(설정이 없으면 회원은 시연용, 리뷰는 배포된 데이터만) */
export const supabaseEnabled = Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function supabaseBrowser(): SupabaseClient | null {
  if (!supabaseEnabled || typeof window === "undefined") return null;
  client ??= createClient(URL!, KEY!, {
    auth: { storageKey: "fitmap.supabase.auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
