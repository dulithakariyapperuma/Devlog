-- 4 of 4: the project hub.
--
-- 1. People see only the projects they are added to. Office admins see them all.
-- 2. Each project gets tasks with steps, and links to files kept elsewhere.
--
-- On an existing database, everyone who already worked on a project (wrote an
-- entry, reported or was given a bug, or chatted) is added to it, so nobody is
-- shut out of their own work. Everyone else has to be added by an admin.

-- ── Projects ────────────────────────────────────────────────────────────────

alter table public.projects add column client text not null default '';
alter table public.project_members add column is_lead boolean not null default false;

-- Allow "paused" too. The old check may have any name, so look it up.
do $$
declare
    old_check record;
begin
    for old_check in
        select conname from pg_constraint
        where conrelid = 'public.projects'::regclass and contype = 'c'
          and pg_get_constraintdef(oid) like '%status%'
    loop
        execute format('alter table public.projects drop constraint %I', old_check.conname);
    end loop;
end $$;
alter table public.projects
    add constraint projects_status_check check (status in ('active', 'paused', 'completed'));

insert into public.project_members (project_id, member_id)
select distinct worked.project_id, worked.person
from (
    select project_id, author_id from public.solution_entries
    union select project_id, reported_by_id from public.bug_reports
    union select project_id, assignee_id from public.bug_reports
    union select project_id, author_id from public.chat_messages
) worked (project_id, person)
join public.projects p on p.id = worked.project_id
join public.office_members o
    on o.office_id = p.office_id and o.user_id = worked.person and o.removed_at is null
on conflict do nothing;

-- ── Tasks, steps and links ──────────────────────────────────────────────────
-- Steps and needs repeat the task's project_id. The two-column foreign keys
-- then guarantee that a task can only point to things in its own project.

create table public.tasks (
    id             uuid primary key default gen_random_uuid(),
    project_id     uuid not null references public.projects (id) on delete cascade,
    title          text not null check (char_length(btrim(title)) between 1 and 200),
    details        text not null default '',
    status         text not null default 'todo' check (status in ('todo', 'in-progress', 'done')),
    assignee_id    uuid references public.profiles (id) on delete set null,
    due_date       date,
    created_by_id  uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    unique (id, project_id)
);

create table public.task_steps (
    id          uuid primary key default gen_random_uuid(),
    task_id     uuid not null,
    project_id  uuid not null,
    position    integer not null,
    text        text not null check (char_length(btrim(text)) between 1 and 500),
    done        boolean not null default false,
    done_by_id  uuid references public.profiles (id) on delete set null,
    done_at     timestamptz,
    foreign key (task_id, project_id) references public.tasks (id, project_id) on delete cascade
);

-- A link must start with http:// or https://. Anything else, such as
-- "javascript:", could run code when a colleague clicks it.
create table public.links (
    id           uuid primary key default gen_random_uuid(),
    project_id   uuid not null references public.projects (id) on delete cascade,
    title        text not null check (char_length(btrim(title)) between 1 and 200),
    url          text not null check (url ~* '^https?://' and char_length(url) <= 2000),
    added_by_id  uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at   timestamptz not null default now(),
    unique (id, project_id)
);

alter table public.solution_entries add unique (id, project_id);

-- What a task needs: a link or a note.
create table public.task_needs (
    id          uuid primary key default gen_random_uuid(),
    task_id     uuid not null,
    project_id  uuid not null,
    link_id     uuid,
    entry_id    uuid,
    check (num_nonnulls(link_id, entry_id) = 1),
    unique (task_id, link_id),
    unique (task_id, entry_id),
    foreign key (task_id, project_id) references public.tasks (id, project_id) on delete cascade,
    foreign key (link_id, project_id) references public.links (id, project_id) on delete cascade,
    foreign key (entry_id, project_id) references public.solution_entries (id, project_id) on delete cascade
);

create index tasks_project_idx      on public.tasks (project_id);
create index tasks_assignee_idx     on public.tasks (assignee_id);
create index task_steps_task_idx    on public.task_steps (task_id, position);
create index task_needs_link_idx    on public.task_needs (link_id);
create index task_needs_entry_idx   on public.task_needs (entry_id);
create index links_project_idx      on public.links (project_id);

create trigger touch_updated_at before update on public.tasks
    for each row execute function private.touch_updated_at();

-- The database writes down who ticked a step, so nobody can tick in another name.
create function private.stamp_step() returns trigger
language plpgsql set search_path = '' as $$
begin
    if tg_op = 'INSERT' or new.done is distinct from old.done then
        new.done_by_id := case when new.done then auth.uid() end;
        new.done_at := case when new.done then now() end;
    end if;
    return new;
end $$;

create trigger stamp_step before insert or update on public.task_steps
    for each row execute function private.stamp_step();

-- Work can only be given to someone who can open the project. This looks only
-- when the person changes, so a task or bug that belongs to someone who has
-- since left can still be edited.
create function private.check_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if new.assignee_id is null then
        return new;
    elsif tg_op = 'UPDATE' and new.assignee_id is not distinct from old.assignee_id then
        return new;
    end if;

    if not exists (
        select 1
        from public.projects p
        join public.office_members o
            on o.office_id = p.office_id and o.user_id = new.assignee_id and o.removed_at is null
        where p.id = new.project_id
          and (o.is_admin or exists (
              select 1 from public.project_members m
              where m.project_id = p.id and m.member_id = new.assignee_id
          ))
    ) then
        raise exception 'This person is not on the project yet. Add them to it first.';
    end if;
    return new;
end $$;

create trigger check_assignee before insert or update on public.tasks
    for each row execute function private.check_assignee();
create trigger check_assignee before insert or update on public.bug_reports
    for each row execute function private.check_assignee();

-- ── Who can open which project ──────────────────────────────────────────────

create function private.my_projects() returns setof uuid
language sql stable security definer set search_path = '' as $$
    select p.id from public.projects p
    where p.office_id = private.current_office_id()
      and (
          private.is_office_admin()
          or exists (
              select 1 from public.project_members m
              where m.project_id = p.id and m.member_id = auth.uid()
          )
      )
$$;

-- Creates or changes a project together with its people, all or nothing.
-- "people" is everyone on the project, "leads" are the ones who run it.
create function public.save_project(
    project uuid, project_name text, project_client text, project_description text,
    project_status text, starts date, ends date, leads uuid[], people uuid[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if my_office is null then
        raise exception 'Please create or join an office first.';
    end if;
    if char_length(btrim(coalesce(project_name, ''))) not between 1 and 120 then
        raise exception 'Please enter a project name of up to 120 characters.';
    end if;
    leads := array_remove(coalesce(leads, '{}'), null);
    people := array_remove(coalesce(people, '{}'), null) || leads;

    if not exists (select 1 from public.projects p where p.id = project) then
        insert into public.projects (id, office_id, name, client, description, status, start_date, end_date)
        values (project, my_office, btrim(project_name), btrim(coalesce(project_client, '')),
                coalesce(project_description, ''), project_status, starts, ends);
        -- Someone has to be able to run the new project.
        if not private.is_office_admin() then
            leads := leads || auth.uid();
            people := people || auth.uid();
        end if;
    elsif project in (select private.my_projects()) and (
        private.is_office_admin()
        or exists (
            select 1 from public.project_members m
            where m.project_id = project and m.member_id = auth.uid() and m.is_lead
        )
    ) then
        update public.projects p
        set name = btrim(project_name), client = btrim(coalesce(project_client, '')),
            description = coalesce(project_description, ''), status = project_status,
            start_date = starts, end_date = ends
        where p.id = project;
    else
        raise exception 'Only the project lead or an office admin can change this project.';
    end if;

    if exists (
        select 1 from unnest(people) as person
        where not exists (
            select 1 from public.office_members o
            where o.office_id = my_office and o.user_id = person and o.removed_at is null
        )
    ) then
        raise exception 'Someone you picked is no longer in the office. Reload the page and try again.';
    end if;

    delete from public.project_members m
    where m.project_id = project and m.member_id <> all (people);

    insert into public.project_members as m (project_id, member_id, is_lead)
    select project, person, person = any (leads)
    from (select distinct unnest(people)) as chosen (person)
    on conflict (project_id, member_id)
        do update set is_lead = excluded.is_lead where m.is_lead is distinct from excluded.is_lead;
end $$;

-- ── Access rules ────────────────────────────────────────────────────────────
-- Replace the "everyone in the office" rules with "everyone on the project".

do $$
declare
    old record;
begin
    for old in
        select policyname, tablename from pg_policies
        where schemaname = 'public'
          and tablename in ('projects', 'project_members', 'solution_entries', 'bug_reports', 'chat_messages')
    loop
        execute format('drop policy %I on public.%I', old.policyname, old.tablename);
    end loop;
end $$;
drop function private.project_in_my_office(uuid);

alter table public.tasks      enable row level security;
alter table public.task_steps enable row level security;
alter table public.task_needs enable row level security;
alter table public.links      enable row level security;

revoke all on public.tasks, public.task_steps, public.task_needs, public.links
    from public, anon, authenticated;

-- Projects and their people now change only through save_project.
revoke insert, update         on public.projects        from authenticated;
revoke insert, update, delete on public.project_members from authenticated;

grant select, insert, delete on public.tasks      to authenticated;
grant update (title, details, status, assignee_id, due_date) on public.tasks to authenticated;
grant select, insert, delete on public.task_steps to authenticated;
grant update (position, text, done) on public.task_steps to authenticated;
grant select, insert, delete on public.task_needs to authenticated;
grant select, insert, delete on public.links      to authenticated;
grant update (title, url)    on public.links      to authenticated;

create policy "See your projects" on public.projects for select to authenticated
    using (id in (select private.my_projects()));
create policy "Admins delete projects" on public.projects for delete to authenticated
    using (id in (select private.my_projects()) and (select private.is_office_admin()));

create policy "See who is on your projects" on public.project_members for select to authenticated
    using (project_id in (select private.my_projects()));

create policy "See project entries" on public.solution_entries for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Add entries as yourself" on public.solution_entries for insert to authenticated
    with check (author_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy "Edit project entries" on public.solution_entries for update to authenticated
    using (project_id in (select private.my_projects()));
create policy "Delete project entries" on public.solution_entries for delete to authenticated
    using (project_id in (select private.my_projects()));

create policy "See project bugs" on public.bug_reports for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Report bugs as yourself" on public.bug_reports for insert to authenticated
    with check (reported_by_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy "Edit project bugs" on public.bug_reports for update to authenticated
    using (project_id in (select private.my_projects()));
create policy "Delete project bugs" on public.bug_reports for delete to authenticated
    using (project_id in (select private.my_projects()));

create policy "See project chat" on public.chat_messages for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Chat as yourself" on public.chat_messages for insert to authenticated
    with check (author_id = (select auth.uid()) and project_id in (select private.my_projects()));

create policy "See project tasks" on public.tasks for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Create tasks as yourself" on public.tasks for insert to authenticated
    with check (created_by_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy "Edit project tasks" on public.tasks for update to authenticated
    using (project_id in (select private.my_projects()));
create policy "Delete project tasks" on public.tasks for delete to authenticated
    using (project_id in (select private.my_projects()));

create policy "Project steps" on public.task_steps for all to authenticated
    using (project_id in (select private.my_projects()))
    with check (project_id in (select private.my_projects()));

create policy "Project task needs" on public.task_needs for all to authenticated
    using (project_id in (select private.my_projects()))
    with check (project_id in (select private.my_projects()));

create policy "See project links" on public.links for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Add links as yourself" on public.links for insert to authenticated
    with check (added_by_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy "Edit project links" on public.links for update to authenticated
    using (project_id in (select private.my_projects()));
create policy "Delete project links" on public.links for delete to authenticated
    using (project_id in (select private.my_projects()));

revoke execute on all functions in schema private from public;
grant execute on function private.my_projects() to authenticated, service_role;

revoke execute on function
    public.save_project(uuid, text, text, text, text, date, date, uuid[], uuid[])
    from public, anon;
grant execute on function
    public.save_project(uuid, text, text, text, text, date, date, uuid[], uuid[])
    to authenticated;

-- ── Live updates ────────────────────────────────────────────────────────────

do $$
declare
    live_table text;
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        foreach live_table in array array[
            'projects', 'project_members', 'bug_reports', 'tasks', 'task_steps', 'task_needs', 'links'
        ] loop
            if not exists (
                select 1 from pg_publication_tables
                where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = live_table
            ) then
                execute format('alter publication supabase_realtime add table public.%I', live_table);
            end if;
        end loop;
    end if;
end $$;
