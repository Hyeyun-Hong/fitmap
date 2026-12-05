-- 회원이 상품 상세에서 남기는 리뷰. Supabase → SQL Editor에 붙여 넣고 Run 한 번.
-- 쓰기: 로그인한 회원만, 자기 user_id로만, 상품당 1개.
-- 읽기: 누구나 상품 ID · 사이즈 느낌 · 반영 여부만 읽을 수 있다(리뷰 요약 막대에 개수를 더하려고).
--       글 내용과 user_id는 서버(SUPABASE_SECRET_KEY, 편집자 화면)만 읽는다.
create table if not exists public.user_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null check (char_length(product_id) between 1 and 40),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  size_label text check (size_label is null or char_length(size_label) <= 20),
  fit text not null check (fit in ('small', 'true', 'large')),
  body text not null check (char_length(body) between 10 and 500),
  -- 편집자가 이 리뷰를 넣어 AI 요약을 다시 만들고 '모두에게 바로 적용'하면 true(개수를 두 번 세지 않게)
  included boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

alter table public.user_reviews enable row level security;

drop policy if exists "user_reviews_read" on public.user_reviews;
create policy "user_reviews_read" on public.user_reviews
  for select to anon, authenticated using (true);

drop policy if exists "user_reviews_insert_own" on public.user_reviews;
create policy "user_reviews_insert_own" on public.user_reviews
  for insert to authenticated with check (user_id = auth.uid());

-- 열 단위 권한: 브라우저는 개수에 필요한 열만 읽고, 쓸 때도 정해진 열만 넣는다
revoke all on public.user_reviews from anon, authenticated;
grant select (product_id, fit, included) on public.user_reviews to anon, authenticated;
grant insert (product_id, size_label, fit, body) on public.user_reviews to authenticated;
-- update/delete는 브라우저에 주지 않는다(반영 표시는 서버가 한다)
