-- 8 of 8: stop holding other people's secrets, and add notes only their
-- writer can open.
--
-- Three changes, all in one go.
--
-- 1. One-to-one chat is gone. Every conversation now belongs to a project, so
--    what was said about a project stays where the project can find it.
--
-- 2. The saved-login store is gone: no passwords, no usernames, no Vault. A
--    tool that holds a client's credentials has to be defended like a password
--    manager, and this is not one. Keep them in whatever the team already uses
--    and put a link to that sheet in Files.
--
-- 3. Locked notes take its place. The words are locked in the browser with a
--    PIN before they are sent. The server stores only the locked text; it
--    never sees the PIN or the key. Nobody who reads this database can open a
--    note, and nobody can recover one whose PIN is forgotten.
--
-- Anything in the old tables is deleted. Save what you need first.

-- ── 1. One-to-one chat ───────────────────────────────────────────────────────

drop table if exists public.direct_messages cascade;

-- ── 2. The saved-login store ─────────────────────────────────────────────────

drop trigger if exists close_logins on public.project_members;
drop trigger if exists delete_secret on public.logins;

drop function if exists public.save_login(uuid, uuid, text, text, text, date, jsonb, boolean, uuid[]) cascade;
drop function if exists public.set_login_people(uuid, boolean, uuid[]) cascade;
drop function if exists public.open_login(uuid) cascade;
drop function if exists public.delete_login(uuid) cascade;
drop function if exists public.ask_for_login(uuid) cascade;
drop function if exists public.logins_known_by(uuid) cascade;
drop function if exists private.can_open_login(uuid) cascade;
drop function if exists private.close_logins() cascade;
drop function if exists private.delete_login_secret() cascade;

-- login_history and login_access point at logins, so they go with it.
drop table if exists public.login_history cascade;
drop table if exists public.login_access cascade;
drop table if exists public.logins cascade;

-- Dropping the column also drops the rule that a task_need points at exactly
-- one thing, because that rule named login_id. Put it back for the two that
-- are left, or a task could carry a need that points at nothing.
alter table public.task_needs drop column if exists login_id;

do $$
declare
    old_check text;
begin
    select conname into old_check from pg_constraint
    where conrelid = 'public.task_needs'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%num_nonnulls%';
    if old_check is not null then
        execute format('alter table public.task_needs drop constraint %I', old_check);
    end if;
end $$;

alter table public.task_needs add constraint task_needs_one_thing check (num_nonnulls(link_id, entry_id) = 1);

-- The two login notices can no longer happen. Old rows are cleared out before
-- the rule that allowed them is narrowed.
delete from public.notifications where kind in ('login-shared', 'login-asked');

do $$
declare
    old_check text;
begin
    select conname into old_check from pg_constraint
    where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%login-shared%';
    if old_check is not null then
        execute format('alter table public.notifications drop constraint %I', old_check);
    end if;
end $$;

alter table public.notifications add constraint notifications_kind_check check (kind in
    ('task-given', 'task-done', 'bug-given', 'bug-fixed', 'project-added', 'made-admin', 'two-step-reset'));

-- ── 3. Locked notes ──────────────────────────────────────────────────────────

create table if not exists public.locked_notes (
    id         uuid primary key default gen_random_uuid(),
    office_id  uuid not null default private.current_office_id() references public.offices (id) on delete cascade,
    project_id uuid not null references public.projects (id) on delete cascade,
    author_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
    -- Plain, so a note can be told apart in a list without opening it. The
    -- screens warn that the title is not locked.
    title      text not null check (char_length(title) between 1 and 200),
    -- The locked note. Base64, and meaningless without the writer's PIN.
    salt       text not null check (char_length(salt) <= 64),
    iv         text not null check (char_length(iv) <= 64),
    body       text not null check (char_length(body) <= 200000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists locked_notes_mine_idx on public.locked_notes (author_id, project_id, created_at desc);

alter table public.locked_notes enable row level security;

-- Only the person who wrote it, and only while they are still on the project.
-- The PIN already makes the words unreadable; this keeps the locked text itself
-- out of everyone else's hands, so there is nothing for anyone to guess at.
create policy "Read only your own locked notes" on public.locked_notes for select to authenticated
    using (author_id = (select auth.uid()) and project_id in (select private.my_projects()));

create policy "Write only your own locked notes" on public.locked_notes for insert to authenticated
    with check (
        author_id = (select auth.uid())
        and office_id = (select private.current_office_id())
        and project_id in (select private.my_projects())
    );

create policy "Change only your own locked notes" on public.locked_notes for update to authenticated
    using (author_id = (select auth.uid()))
    with check (author_id = (select auth.uid()));

create policy "Delete only your own locked notes" on public.locked_notes for delete to authenticated
    using (author_id = (select auth.uid()));

-- Start from nothing, the way every other table here does, so a signed-out
-- visitor is turned away by the grants before the rules are even consulted.
revoke all on public.locked_notes from public, anon, authenticated;

grant select, insert, update, delete on public.locked_notes to authenticated;

-- Nobody may hand a note to someone else, or rewrite its history.
revoke update (author_id, office_id, project_id, created_at) on public.locked_notes from authenticated;

create or replace function private.touch_locked_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    new.updated_at := now();
    return new;
end $$;

drop trigger if exists locked_note_touched on public.locked_notes;
create trigger locked_note_touched before update on public.locked_notes
    for each row execute function private.touch_locked_note();

-- ── 4. The two functions that still reached for the login tables ─────────────
--
-- Both were written when logins existed. Dropping the tables leaves their
-- bodies pointing at nothing, and plpgsql only finds out when they next run,
-- so they are rewritten here rather than left to fail later.

-- Making someone a normal member no longer has any login access to tidy up.
create or replace function public.set_office_admin(member_id uuid, make_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can do this.';
    end if;
    if member_id = auth.uid() and not make_admin
       and (select count(*) from public.office_members m
            where m.office_id = my_office and m.is_admin and m.removed_at is null) <= 1 then
        raise exception 'An office needs at least one admin.';
    end if;

    update public.office_members m set is_admin = make_admin
    where m.office_id = my_office and m.user_id = set_office_admin.member_id and m.removed_at is null;
    if not found then
        raise exception 'That person is not in your office.';
    end if;

    if make_admin then
        perform private.notify(member_id, 'made-admin', null, my_office, '');
    end if;
end $$;

-- Ends someone's time in the office: hands over their open work and takes away
-- every kind of access. There are no longer any passwords to flag.
create or replace function private.end_membership(office uuid, person uuid, hand_over_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if hand_over_to is not null then
        insert into public.project_members (project_id, member_id)
        select distinct work.project_id, hand_over_to
        from (
            select t.project_id from public.tasks t where t.assignee_id = person and t.status <> 'done'
            union
            select b.project_id from public.bug_reports b
            where b.assignee_id = person and b.status in ('open', 'in-review')
        ) work
        join public.projects p on p.id = work.project_id and p.office_id = office
        where not private.is_on_project(hand_over_to, work.project_id);
    end if;
    update public.tasks t set assignee_id = hand_over_to from public.projects p
    where p.id = t.project_id and p.office_id = office and t.assignee_id = person and t.status <> 'done';
    update public.bug_reports b set assignee_id = hand_over_to from public.projects p
    where p.id = b.project_id and p.office_id = office and b.assignee_id = person and b.status in ('open', 'in-review');

    update public.office_members m set removed_at = now(), is_admin = false
    where m.office_id = office and m.user_id = person and m.removed_at is null;
    delete from public.project_members m using public.projects p
    where p.id = m.project_id and p.office_id = office and m.member_id = person;
    delete from public.team_members m using public.teams t
    where t.id = m.team_id and t.office_id = office and m.person_id = person;

    -- A locked note is unreadable without its writer's PIN, and they are gone,
    -- so there is nothing left in it for anyone. Keeping it would only leave
    -- a row nobody can ever open.
    delete from public.locked_notes n using public.projects p
    where p.id = n.project_id and p.office_id = office and n.author_id = person;

    -- Cancel the invite link, or the person could use it to walk back in.
    delete from public.office_invites i where i.office_id = office;
end $$;
