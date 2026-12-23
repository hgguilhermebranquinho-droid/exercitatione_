-- ==============================================================================
-- CADÊNCIA — Esquema PostgreSQL (Supabase) com Row Level Security (RLS)
-- Execute este arquivo no SQL Editor do seu projeto Supabase.
-- Todas as tabelas possuem RLS habilitado: cada usuário acessa apenas os
-- próprios registros (auth.uid() = user_id).
-- ==============================================================================

create extension if not exists "pgcrypto";

-- Função utilitária para manter updated_at sincronizado
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 1. PERFIL E PREFERÊNCIAS DO USUÁRIO
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  default_rest_seconds integer not null default 90 check (default_rest_seconds between 10 and 600),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  study_reminder_time time not null default '08:00',
  app_pin_hash text, -- Hash Argon2id opcional gerenciado pelo BFF (nunca texto puro)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria perfil automaticamente ao cadastrar usuário no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. ABA 1 — MARCADOR DE LEITURA (LIVROS E MANGÁS)
-- ------------------------------------------------------------------------------
create table if not exists public.reading_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '',
  kind text not null default 'manga' check (kind in ('livro', 'manga', 'hq', 'artigo')),
  status text not null default 'lendo' check (status in ('lendo', 'pausado', 'concluido', 'quero_ler')),
  cover_url text,
  screenshot_url text,
  progress_unit text not null default 'capitulo' check (progress_unit in ('capitulo', 'pagina')),
  current_progress numeric(10,2) not null default 0 check (current_progress >= 0),
  total_progress numeric(10,2) check (total_progress is null or total_progress >= 0),
  source_link text,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reading_items_user_last on public.reading_items(user_id, last_read_at desc);

alter table public.reading_items enable row level security;

create policy "reading_items_own_all" on public.reading_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_reading_items_updated_at
  before update on public.reading_items
  for each row execute function public.set_updated_at();

create table if not exists public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reading_item_id uuid not null references public.reading_items(id) on delete cascade,
  kind text not null default 'nota' check (kind in ('nota', 'lembrete')),
  content text not null check (char_length(content) between 1 and 2000),
  remind_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reading_notes_item on public.reading_notes(reading_item_id, created_at desc);

alter table public.reading_notes enable row level security;

create policy "reading_notes_own_all" on public.reading_notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_reading_notes_updated_at
  before update on public.reading_notes
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. ABA 2 — ROTINA DE ESTUDOS
-- ------------------------------------------------------------------------------
create table if not exists public.study_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 120),
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Dom, 6 = Sáb
  start_time time not null,
  end_time time not null,
  color_hex text not null default '#0F766E',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

alter table public.study_schedules enable row level security;

create policy "study_schedules_own_all" on public.study_schedules
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_study_schedules_updated_at
  before update on public.study_schedules
  for each row execute function public.set_updated_at();

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 120),
  session_date date not null,
  start_time time,
  duration_minutes integer not null default 60 check (duration_minutes between 1 and 720),
  completed boolean not null default false,
  color_hex text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_sessions_user_date on public.study_sessions(user_id, session_date desc);

alter table public.study_sessions enable row level security;

create policy "study_sessions_own_all" on public.study_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_study_sessions_updated_at
  before update on public.study_sessions
  for each row execute function public.set_updated_at();

create table if not exists public.study_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('simulado', 'redacao', 'prova')),
  title text not null check (char_length(title) between 1 and 160),
  assessment_date date not null,
  correct_count integer check (correct_count is null or correct_count >= 0),
  total_questions integer check (total_questions is null or total_questions > 0),
  score numeric(7,2) check (score is null or score >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_assessments_user_date on public.study_assessments(user_id, assessment_date desc);

alter table public.study_assessments enable row level security;

create policy "study_assessments_own_all" on public.study_assessments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_study_assessments_updated_at
  before update on public.study_assessments
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. ABA 3 — TREINO (ESTILO HEVY)
-- ------------------------------------------------------------------------------
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  workout_date date not null,
  is_rest_day boolean not null default false,
  completed boolean not null default false,
  rest_seconds integer not null default 90 check (rest_seconds between 10 and 600),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workouts_user_date on public.workouts(user_id, workout_date desc);

alter table public.workouts enable row level security;

create policy "workouts_own_all" on public.workouts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_workouts_updated_at
  before update on public.workouts
  for each row execute function public.set_updated_at();

create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  muscle_group text not null default 'Geral',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_workout_exercises_workout on public.workout_exercises(workout_id, sort_order);

alter table public.workout_exercises enable row level security;

create policy "workout_exercises_own_all" on public.workout_exercises
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.workout_exercises(id) on delete cascade,
  set_number integer not null check (set_number >= 1),
  weight_kg numeric(6,2) not null default 0 check (weight_kg >= 0),
  reps integer not null default 0 check (reps >= 0),
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_workout_sets_exercise on public.workout_sets(exercise_id, set_number);

alter table public.workout_sets enable row level security;

create policy "workout_sets_own_all" on public.workout_sets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.running_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  run_date date not null,
  distance_km numeric(6,2) not null check (distance_km > 0),
  duration_minutes numeric(6,2) not null check (duration_minutes > 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_running_logs_user_date on public.running_logs(user_id, run_date desc);

alter table public.running_logs enable row level security;

create policy "running_logs_own_all" on public.running_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 5. ABA 4 — FINANÇAS
-- ------------------------------------------------------------------------------
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('entrada', 'saida')),
  category text not null check (char_length(category) between 1 and 80),
  description text not null check (char_length(description) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0), -- Armazenado em centavos evita erro de ponto flutuante
  transaction_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_finance_tx_user_date on public.finance_transactions(user_id, transaction_date desc);

alter table public.finance_transactions enable row level security;

create policy "finance_tx_own_all" on public.finance_transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_finance_tx_updated_at
  before update on public.finance_transactions
  for each row execute function public.set_updated_at();

create table if not exists public.fixed_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  category text not null default 'Assinaturas',
  amount_cents bigint not null check (amount_cents > 0),
  due_day smallint not null check (due_day between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.fixed_costs enable row level security;

create policy "fixed_costs_own_all" on public.fixed_costs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_fixed_costs_updated_at
  before update on public.fixed_costs
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 6. ASSINATURAS DE WEB PUSH (PWA)
-- ------------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "push_subs_own_all" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7. RPC — CÁLCULO DAS DUAS CHAMAS DIÁRIAS INDEPENDENTES
-- Dia de descanso (is_rest_day = true) conta como dia válido para a chama de treino.
-- ------------------------------------------------------------------------------
create or replace function public.get_user_streaks(p_today date default current_date)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_workout_streak integer := 0;
  v_study_streak integer := 0;
  v_day date;
  v_hit boolean;
begin
  -- Chama de treino: aceita treino concluído ou dia de descanso
  v_day := p_today;
  loop
    select exists (
      select 1 from public.workouts
      where user_id = auth.uid()
        and workout_date = v_day
        and (completed = true or is_rest_day = true)
    ) into v_hit;

    -- Permite que hoje ainda esteja pendente sem quebrar a sequência de ontem
    if not v_hit and v_day = p_today then
      v_day := v_day - 1;
      continue;
    end if;

    exit when not v_hit;
    v_workout_streak := v_workout_streak + 1;
    v_day := v_day - 1;
  end loop;

  -- Chama de estudo: independente, requer ao menos uma sessão concluída no dia
  v_day := p_today;
  loop
    select exists (
      select 1 from public.study_sessions
      where user_id = auth.uid()
        and session_date = v_day
        and completed = true
    ) into v_hit;

    if not v_hit and v_day = p_today then
      v_day := v_day - 1;
      continue;
    end if;

    exit when not v_hit;
    v_study_streak := v_study_streak + 1;
    v_day := v_day - 1;
  end loop;

  return jsonb_build_object(
    'workout_streak', v_workout_streak,
    'study_streak', v_study_streak
  );
end;
$$;

-- ------------------------------------------------------------------------------
-- 8. STORAGE PRIVADO PARA CAPAS E PRINTS
-- Cada usuário só pode ler/gravar arquivos dentro da pasta {auth.uid()}/...
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy "media_select_own_folder" on storage.objects
  for select using (
    bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "media_insert_own_folder" on storage.objects
  for insert with check (
    bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "media_delete_own_folder" on storage.objects
  for delete using (
    bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
  );
