// 편집자 API(/api/reviews/*) 공통 확인. 서버에서만 import 한다.
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/** 편집자 비밀번호 확인. 설정이 없으면 "unset" */
export function checkEditor(password: unknown): "ok" | "unset" | "wrong" {
  const expected = process.env.EDITOR_PASSWORD;
  if (!expected) return "unset";
  if (typeof password !== "string") return "wrong";
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? "ok" : "wrong";
}

export const editorError = (state: "unset" | "wrong") =>
  state === "unset"
    ? Response.json({ error: "서버에 편집자 비밀번호(EDITOR_PASSWORD)가 아직 설정되지 않았어요." }, { status: 503 })
    : Response.json({ error: "편집자 비밀번호가 맞지 않아요." }, { status: 401 });

/** 서버 키로 여는 Supabase(편집자 API 전용). 키가 없으면 null. SUPABASE_SECRET_KEY는 브라우저에 보내지 않는다 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}
