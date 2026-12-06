-- Plans table for storing build plans
-- Replace localStorage with a plans table in Supabase
-- RLS (Row Level Security) note: Enable RLS and create policies as needed

-- Create the plans table
create table if not exists public.plans (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  pitch text not null,
  schema_sql text not null,
  cursor_prompt text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- Index for faster lookups by name
create index if not exists idx_plans_name on public.plans(name);

-- Index for creation time ordering
create index if not exists idx_plans_created_at on public.plans(created_at desc);

-- Comment explaining the table
comment on table public.plans is 'Stores build plans generated from SpecForge-style product ideas, replacing localStorage persistence';