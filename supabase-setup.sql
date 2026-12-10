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

-- 2. CHỈ ĐÚNG EMAIL ADMIN CỦA BẠN (Supabase Auth) mới được thêm / sửa / xóa
-- (Ngăn người lạ tự đăng ký tài khoản mới rồi sửa/xóa dữ liệu)
drop policy if exists "Authenticated admin can insert portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can insert portfolio_state"
  on public.portfolio_state
  for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'huynhquangthinh28@gmail.com');

drop policy if exists "Authenticated admin can update portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can update portfolio_state"
  on public.portfolio_state
  for update
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'huynhquangthinh28@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'huynhquangthinh28@gmail.com');

drop policy if exists "Authenticated admin can delete portfolio_state" on public.portfolio_state;
create policy "Authenticated admin can delete portfolio_state"
  on public.portfolio_state
  for delete
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'huynhquangthinh28@gmail.com');
