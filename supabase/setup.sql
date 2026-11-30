-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
create table if not exists app_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

-- Lock the table: only the server (using the service role key) can read or write it.
alter table app_state enable row level security;

-- Newer Supabase projects need this so the server key can use the table.
grant select, insert, update, delete on table public.app_state to service_role;
