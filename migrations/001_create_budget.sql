create table if not exists budget_state (
  owner_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
