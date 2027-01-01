-- AutoShorts Studio v2 — Multi-User SaaS Schema (Supabase Postgres + RLS)
-- Run this once in Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. User profiles & daily SaaS quotas
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  plan text not null default 'free' check (plan in ('free', 'pro', 'admin')),
  daily_video_quota int not null default 3,
  created_at timestamptz not null default now()
);

-- 2. Per-user encrypted API providers (custom + catalog selections)
create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  base_url text not null,
  model_id text not null default '',
  provider_kind text not null default 'openai_compatible'
    check (provider_kind in ('openai_compatible', 'gemini', 'openrouter', 'anthropic', 'tts', 'image', 'video', 'custom')),
  api_key_encrypted text not null default '',
  api_key_hint text not null default '',
  is_active boolean not null default true,
  last_test_ok boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Four configurable agents per user (+ chat orchestrator)
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null check (agent_key in ('chat', 'research', 'script_qa', 'video_builder', 'upload')),
  display_name text not null,
  provider_id uuid references public.providers(id) on delete set null,
  model_id text not null default '',
  system_prompt text not null default '',
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, agent_key)
);

-- 4. Official OAuth platform connections (NO raw passwords ever stored)
create table if not exists public.platform_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('youtube', 'instagram', 'facebook', 'tiktok', 'gdrive')),
  account_label text not null default '',
  external_account_id text not null default '',
  access_token_encrypted text not null default '',
  refresh_token_encrypted text not null default '',
  scopes text[] not null default '{}',
  expires_at timestamptz,
  status text not null default 'connected' check (status in ('connected', 'expired', 'review_required', 'disconnected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, platform, external_account_id)
);

-- 5. Per-user custom schedules (all 3 upload modes supported)
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Daily AI Short',
  agent_key text not null default 'full_pipeline',
  time_ist text not null default '08:00',
  days_of_week int[] not null default '{1,2,3,4,5,6,7}',
  lang text not null default 'auto' check (lang in ('auto', 'hi', 'en')),
  theme text not null default 'auto' check (theme in ('auto', 'dark_neon', 'light_blueprint')),
  platforms text[] not null default '{youtube}',
  upload_mode text not null default 'preview_approve'
    check (upload_mode in ('preview_approve', 'auto_upload', 'scheduled_auto')),
  publish_at_ist text,
  enabled boolean not null default true,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Pipeline jobs (4-agent state machine)
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_id uuid references public.schedules(id) on delete set null,
  topic text not null default '',
  lang text not null default 'auto',
  theme text not null default 'auto',
  platforms text[] not null default '{youtube}',
  upload_mode text not null default 'preview_approve'
    check (upload_mode in ('preview_approve', 'auto_upload', 'scheduled_auto')),
  status text not null default 'queued'
    check (status in ('queued', 'researching', 'scripting_qa', 'rendering', 'awaiting_approval', 'scheduled_publish', 'uploading', 'published', 'failed')),
  progress int not null default 0 check (progress between 0 and 100),
  agent_logs jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  video_url text not null default '',
  poster_url text not null default '',
  sheet_url text not null default '',
  audio_url text not null default '',
  drive_url text not null default '',
  published_links jsonb not null default '{}'::jsonb,
  error_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Chat messages (inline video cards & tool-call traces)
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  content text not null default '',
  tool_calls jsonb not null default '[]'::jsonb,
  job_id uuid references public.jobs(id) on delete set null,
  media jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. Daily usage counter for SaaS quotas
create table if not exists public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  videos_rendered int not null default 0,
  chat_requests int not null default 0,
  primary key (user_id, day)
);

-- Row Level Security (strict per-user isolation)
alter table public.profiles enable row level security;
alter table public.providers enable row level security;
alter table public.agents enable row level security;
alter table public.platform_connections enable row level security;
alter table public.schedules enable row level security;
alter table public.jobs enable row level security;
alter table public.chat_messages enable row level security;
alter table public.daily_usage enable row level security;

create policy "profiles_own" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "providers_own" on public.providers for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "agents_own" on public.agents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "platforms_own" on public.platform_connections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "schedules_own" on public.schedules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "jobs_own" on public.jobs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "chat_own" on public.chat_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "usage_own" on public.daily_usage for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Auto-bootstrap profile & 5 default agent rows on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,'user'), '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
  ) on conflict (id) do nothing;

  insert into public.agents (user_id, agent_key, display_name, model_id)
  values
    (new.id, 'chat', 'Studio Chat Controller', 'gemini-3.5-flash-lite'),
    (new.id, 'research', 'Agent 1 · Research', 'gemini-3.5-flash-lite'),
    (new.id, 'script_qa', 'Agent 2 · Script, SEO & QA', 'gemini-3.5-flash-lite'),
    (new.id, 'video_builder', 'Agent 3 · Video & Voice Builder', 'gemini-3.8-flash-tts'),
    (new.id, 'upload', 'Agent 4 · Multi-Platform Upload', 'oauth-router')
  on conflict (user_id, agent_key) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable Supabase Realtime for live chat inline video cards & job progress
alter publication supabase_realtime add table public.jobs;
alter publication supabase_realtime add table public.chat_messages;

-- Optional pg_cron (enable pg_cron + pg_net extensions in Supabase Dashboard):
-- select cron.schedule('autoshorts-dispatch-every-5m', '*/5 * * * *', $$
--   select net.http_post(
--     url := 'https://YOUR_VERCEL_APP.vercel.app/api/scheduler',
--     headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET')
--   );
-- $$);
