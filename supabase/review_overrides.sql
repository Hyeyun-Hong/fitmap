-- 편집자 '모두에게 바로 적용'용 표. Supabase → SQL Editor에 붙여 넣고 Run 한 번.
-- 누구나 읽을 수 있고, 쓰기는 서버(SUPABASE_SECRET_KEY)만 할 수 있다.
create table if not exists public.review_overrides (
  product_id text primary key,
  summary jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.review_overrides enable row level security;

drop policy if exists "review_overrides_read" on public.review_overrides;
create policy "review_overrides_read" on public.review_overrides
  for select to anon, authenticated using (true);

grant select on public.review_overrides to anon, authenticated;
-- insert/update/delete 정책은 일부러 만들지 않는다(브라우저에서 못 쓰게)
