-- ============================================================
-- AI Academic Platform — Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ──────────────────────────────────────────
-- 1. Users (extends Supabase auth.users)
-- ──────────────────────────────────────────
create table public.profiles (
    id             uuid primary key references auth.users(id) on delete cascade,
    full_name      text not null default '',
    email          text not null,
    avatar_url     text,
    preferences    jsonb not null default '{"theme":"dark","difficulty":"medium","language":"en"}'::jsonb,
    streak_count   int not null default 0,
    last_active    timestamptz not null default now(),
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
    insert into public.profiles (id, email, full_name)
    values (
        new.id,
        new.email,
        coalesce(new.raw_user_meta_data->>'full_name', '')
    );
    return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ──────────────────────────────────────────
-- 2. Chat History
-- ──────────────────────────────────────────
create table public.chat_history (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    session_id    text not null,
    role          text not null check (role in ('user', 'assistant')),
    content       text not null,
    tool          text not null default 'general',
    model_used    text,
    tokens_used   int default 0,
    metadata      jsonb default '{}'::jsonb,
    created_at    timestamptz not null default now()
);
create index idx_chat_user on public.chat_history(user_id, created_at desc);
create index idx_chat_session on public.chat_history(session_id, created_at);

-- ──────────────────────────────────────────
-- 3. Study Sessions
-- ──────────────────────────────────────────
create table public.study_sessions (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    tool          text not null,
    subject       text,
    duration_mins int not null default 0,
    topics        text[] default '{}',
    started_at    timestamptz not null default now(),
    ended_at      timestamptz,
    created_at    timestamptz not null default now()
);
create index idx_sessions_user on public.study_sessions(user_id, started_at desc);

-- ──────────────────────────────────────────
-- 4. Quiz Results
-- ──────────────────────────────────────────
create table public.quiz_results (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    subject       text not null,
    difficulty    text not null default 'medium',
    total_questions int not null,
    correct       int not null,
    score_pct     numeric(5,2) not null,
    questions     jsonb not null default '[]'::jsonb,
    time_taken_s  int,
    created_at    timestamptz not null default now()
);
create index idx_quiz_user on public.quiz_results(user_id, created_at desc);

-- ──────────────────────────────────────────
-- 5. Assignments
-- ──────────────────────────────────────────
create table public.assignments (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    title         text not null,
    topic         text not null,
    style         text not null default 'essay',
    word_count    int,
    content       text not null,
    feedback      text,
    grade         text,
    created_at    timestamptz not null default now()
);
create index idx_assignments_user on public.assignments(user_id, created_at desc);

-- ──────────────────────────────────────────
-- 6. Notes
-- ──────────────────────────────────────────
create table public.notes (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    title         text not null default 'Untitled',
    original_text text not null,
    summary       text,
    subject       text,
    tags          text[] default '{}',
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);
create index idx_notes_user on public.notes(user_id, created_at desc);

-- ──────────────────────────────────────────
-- 7. Feature Usage Analytics
-- ──────────────────────────────────────────
create table public.feature_usage (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    feature       text not null,
    action        text not null default 'use',
    metadata      jsonb default '{}'::jsonb,
    created_at    timestamptz not null default now()
);
create index idx_usage_user on public.feature_usage(user_id, created_at desc);
create index idx_usage_feature on public.feature_usage(feature, created_at desc);

-- ──────────────────────────────────────────
-- 8. PDF Documents (metadata; files in Storage)
-- ──────────────────────────────────────────
create table public.pdf_documents (
    id            uuid primary key default uuid_generate_v4(),
    user_id       uuid not null references public.profiles(id) on delete cascade,
    filename      text not null,
    page_count    int default 0,
    text_content  text,
    storage_path  text,
    created_at    timestamptz not null default now()
);
create index idx_pdf_user on public.pdf_documents(user_id, created_at desc);

-- ──────────────────────────────────────────
-- Row Level Security
-- ──────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.chat_history enable row level security;
alter table public.study_sessions enable row level security;
alter table public.quiz_results enable row level security;
alter table public.assignments enable row level security;
alter table public.notes enable row level security;
alter table public.feature_usage enable row level security;
alter table public.pdf_documents enable row level security;

-- Policy: Users can only access their own data
create policy "Users manage own profile" on public.profiles for all using (auth.uid() = id);
create policy "Users manage own chats" on public.chat_history for all using (auth.uid() = user_id);
create policy "Users manage own sessions" on public.study_sessions for all using (auth.uid() = user_id);
create policy "Users manage own quizzes" on public.quiz_results for all using (auth.uid() = user_id);
create policy "Users manage own assignments" on public.assignments for all using (auth.uid() = user_id);
create policy "Users manage own notes" on public.notes for all using (auth.uid() = user_id);
create policy "Users manage own usage" on public.feature_usage for all using (auth.uid() = user_id);
create policy "Users manage own pdfs" on public.pdf_documents for all using (auth.uid() = user_id);

-- ──────────────────────────────────────────
-- Dashboard Views
-- ──────────────────────────────────────────
create or replace view public.user_stats as
select
    p.id as user_id,
    p.full_name,
    p.streak_count,
    (select count(*) from public.chat_history where user_id = p.id) as total_messages,
    (select count(*) from public.quiz_results where user_id = p.id) as total_quizzes,
    (select coalesce(avg(score_pct), 0) from public.quiz_results where user_id = p.id) as avg_quiz_score,
    (select coalesce(sum(duration_mins), 0) from public.study_sessions where user_id = p.id) as total_study_mins,
    (select count(distinct subject) from public.quiz_results where user_id = p.id) as subjects_covered
from public.profiles p;
