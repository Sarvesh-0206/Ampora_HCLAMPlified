-- Supabase/PostgreSQL schema scaffold for upcoming phases.

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null,
  career_goal text,
  experience_level text,
  weekly_study_hours int,
  created_at timestamptz not null default now()
);

create table if not exists learner_profiles (
  student_id uuid primary key references students(id) on delete cascade,
  skills jsonb not null default '{}'::jsonb,
  completed_courses jsonb not null default '[]'::jsonb,
  interests jsonb not null default '[]'::jsonb,
  learning_preference jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists learning_roadmaps (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  roadmap jsonb not null,
  skill_gaps jsonb not null default '[]'::jsonb,
  recommended_next_skill text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
