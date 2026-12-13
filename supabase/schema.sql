-- Run this in Supabase Dashboard > SQL Editor.
create table if not exists public.visitor_logs (
  id bigint generated always as identity primary key,
  ip_address text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Keep the table inaccessible to browser/public API roles.
alter table public.visitor_logs enable row level security;

revoke all on table public.visitor_logs from anon, authenticated;
