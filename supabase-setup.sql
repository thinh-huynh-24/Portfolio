-- ============================================================================
-- Chạy đoạn SQL này 1 lần duy nhất trong Supabase -> SQL Editor -> New query
-- Tạo bảng lưu toàn bộ Projects, About/Journey, BGM Playlist + bảo mật RLS
-- ============================================================================

create table if not exists public.portfolio_state (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Bật Row Level Security (RLS)
alter table public.portfolio_state enable row level security;

-- Cấp quyền bảng cho role anon (đọc) và authenticated (đọc + ghi)
grant usage on schema public to anon, authenticated;
grant select on table public.portfolio_state to anon, authenticated;
grant insert, update, delete on table public.portfolio_state to authenticated;

-- 1. Cho phép TẤT CẢ khách truy cập đọc dữ liệu portfolio
drop policy if exists "Public can read portfolio_state" on public.portfolio_state;
create policy "Public can read portfolio_state"
  on public.portfolio_state
  for select
  using (true);

-- 2. CHỈ ĐÚNG TÀI KHOẢN ADMIN CỦA BẠN (theo đúng User ID trong Supabase Auth) mới được thêm / sửa / xóa
-- (Ngăn người lạ tự đăng ký tài khoản mới rồi sửa/xóa dữ liệu)
drop policy if exists "Authenticated admin can insert portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can insert portfolio_state"
  on public.portfolio_state
  for insert
  to authenticated
  with check (auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid);

drop policy if exists "Authenticated admin can update portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can update portfolio_state"
  on public.portfolio_state
  for update
  to authenticated
  using (auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid)
  with check (auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid);

drop policy if exists "Authenticated admin can delete portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can delete portfolio_state"
  on public.portfolio_state
  for delete
  to authenticated
  using (auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid);

-- ============================================================================
-- BỘ ĐẾM LƯỢT TRUY CẬP (CHỈ ADMIN ĐƯỢC XEM, KHÁCH KHÔNG ĐỌC ĐƯỢC)
-- ============================================================================
create table if not exists public.portfolio_visits (
  id int primary key check (id = 1),
  total_visits bigint not null default 0,
  unique_visitors bigint not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.portfolio_visits (id, total_visits, unique_visitors)
values (1, 0, 0)
on conflict (id) do nothing;

alter table public.portfolio_visits enable row level security;

revoke all on table public.portfolio_visits from anon, authenticated;
grant select on table public.portfolio_visits to authenticated;

drop policy if exists "Only admin can read portfolio_visits" on public.portfolio_visits;
create policy "Only admin can read portfolio_visits"
  on public.portfolio_visits
  for select
  to authenticated
  using (auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid);

create or replace function public.record_portfolio_visit(is_new_visitor boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Không đếm lượt truy cập của Admin
  if auth.uid() = '1b3bc7d0-5a91-4fd4-8fd0-d7ab815ff08a'::uuid then
    return;
  end if;

  update public.portfolio_visits
  set
    total_visits = total_visits + 1,
    unique_visitors = unique_visitors + (case when is_new_visitor then 1 else 0 end),
    updated_at = now()
  where id = 1;
end;
$$;

revoke all on function public.record_portfolio_visit(boolean) from public;
grant execute on function public.record_portfolio_visit(boolean) to anon, authenticated;
