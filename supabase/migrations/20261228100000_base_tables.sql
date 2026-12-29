-- 1 of 5: the tables DevLog already used.
--
-- Every statement is "if not exists", so on a database that already has these
-- tables this file changes nothing. It must run before the office migration.

create table if not exists public.profiles (
    id          uuid primary key references auth.users (id) on delete cascade,
    name        text not null,
    avatar      text not null default '',
    status      text not null default 'offline' check (status in ('online', 'away', 'offline')),
    role        text not null default 'Member',
    email       text not null,
    created_at  timestamptz not null default now()
);

create table if not exists public.projects (
    id          uuid primary key default gen_random_uuid(),
    name        text not null,
    description text not null default '',
    status      text not null default 'active' check (status in ('active', 'completed')),
    start_date  date not null default current_date,
    end_date    date,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table if not exists public.project_members (
    project_id  uuid not null references public.projects (id) on delete cascade,
    member_id   uuid not null references public.profiles (id) on delete cascade,
    primary key (project_id, member_id)
);

-- Authors are "on delete restrict": deleting a login must not silently delete
-- the answers that person wrote. Remove people from the office instead.
create table if not exists public.solution_entries (
    id            uuid primary key default gen_random_uuid(),
    project_id    uuid not null references public.projects (id) on delete cascade,
    author_id     uuid not null references public.profiles (id) on delete restrict,
    status        text not null default 'resolved' check (status in ('resolved', 'in-progress')),
    title         text not null,
    module        text not null,
    error_message text,
    explanation   text not null,
    code_snippet  text,
    created_at    timestamptz not null default now()
);

create table if not exists public.bug_reports (
    id                 uuid primary key default gen_random_uuid(),
    title              text not null,
    description        text not null,
    steps_to_reproduce text,
    expected_behavior  text,
    actual_behavior    text,
    severity           text not null default 'medium' check (severity in ('critical', 'high', 'medium', 'low')),
    priority           text not null default 'normal' check (priority in ('urgent', 'high', 'normal', 'low')),
    status             text not null default 'open' check (status in ('open', 'in-review', 'resolved', 'closed')),
    project_id         uuid not null references public.projects (id) on delete cascade,
    module             text not null,
    assignee_id        uuid references public.profiles (id) on delete set null,
    reported_by_id     uuid not null references public.profiles (id) on delete restrict,
    screenshot_note    text,
    created_at         timestamptz not null default now(),
    updated_at         timestamptz not null default now()
);

create table if not exists public.chat_messages (
    id          uuid primary key default gen_random_uuid(),
    project_id  uuid not null references public.projects (id) on delete cascade,
    author_id   uuid not null references public.profiles (id) on delete restrict,
    text        text not null,
    created_at  timestamptz not null default now()
);

create index if not exists project_members_member_idx   on public.project_members (member_id);
create index if not exists solution_entries_project_idx on public.solution_entries (project_id, created_at desc);
create index if not exists bug_reports_project_idx      on public.bug_reports (project_id, created_at desc);
create index if not exists chat_messages_project_idx    on public.chat_messages (project_id, created_at);
