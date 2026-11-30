-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
create table if not exists app_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

-- Lock the table: only the server (using the service role key) can read or write it.
alter table app_state enable row level security;
