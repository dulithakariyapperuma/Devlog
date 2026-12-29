-- 2 of 5: give every office its own private space.
--
-- The database itself enforces the separation (row level security), so one
-- office can never read another's data even if the app has a bug.
--
-- On an existing database, all current people and projects move into one office
-- called "My Office". Existing admins stay admins.

-- ── Tables ──────────────────────────────────────────────────────────────────

create table public.offices (
    id          uuid primary key default gen_random_uuid(),
    name        text not null check (char_length(btrim(name)) between 1 and 80),
    created_at  timestamptz not null default now()
);

-- Removing someone sets removed_at and keeps the row, so the answers they wrote
-- still show their name.
create table public.office_members (
    office_id   uuid not null references public.offices (id) on delete cascade,
    user_id     uuid not null references public.profiles (id) on delete cascade,
    is_admin    boolean not null default false,
    joined_at   timestamptz not null default now(),
    removed_at  timestamptz,
    primary key (office_id, user_id)
);

-- A person works in one office at a time.
create unique index office_members_one_active_office
    on public.office_members (user_id) where removed_at is null;

-- One live invite link per office. Making a new link replaces the old one.
create table public.office_invites (
    office_id   uuid primary key references public.offices (id) on delete cascade,
    code        text not null unique,
    expires_at  timestamptz not null
);

alter table public.projects
    add column office_id uuid references public.offices (id) on delete cascade;

-- ── Move existing data into a first office ──────────────────────────────────

do $$
declare
    first_office uuid;
begin
    if exists (select 1 from public.profiles) or exists (select 1 from public.projects) then
        insert into public.offices (name) values ('My Office') returning id into first_office;

        -- to_jsonb lets this work whether or not the old is_admin column exists.
        insert into public.office_members (office_id, user_id, is_admin)
        select first_office, p.id, coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false)
        from public.profiles p;

        -- An office always needs an admin: fall back to the oldest account.
        if not exists (select 1 from public.office_members where is_admin) then
            update public.office_members set is_admin = true
            where user_id = (select id from public.profiles order by created_at, id limit 1);
        end if;

        update public.projects set office_id = first_office;
    end if;

    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_admin'
    ) then
        comment on column public.profiles.is_admin is
            'No longer used. Admin rights live in office_members.is_admin.';
    end if;
end $$;

-- ── Helpers used by the access rules ────────────────────────────────────────
-- They live in a schema the API does not expose. "security definer" lets a rule
-- look up membership without triggering the rules on office_members again.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create function private.current_office_id() returns uuid
language sql stable security definer set search_path = '' as $$
    select office_id from public.office_members
    where user_id = auth.uid() and removed_at is null
$$;

create function private.is_office_admin() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.office_members
        where user_id = auth.uid() and removed_at is null and is_admin
    )
$$;

-- True for current and former members, so old bugs and answers stay editable.
create function private.in_my_office(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.office_members
        where user_id = person and office_id = private.current_office_id()
    )
$$;

create function private.project_in_my_office(project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.projects
        where id = project and office_id = private.current_office_id()
    )
$$;

alter table public.projects alter column office_id set default private.current_office_id();
alter table public.projects alter column office_id set not null;
create index projects_office_idx on public.projects (office_id, created_at desc);

-- ── Profile for every new login ─────────────────────────────────────────────

create function private.create_profile(user_id uuid, user_email text, details jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
    full_name text := coalesce(nullif(btrim(details ->> 'name'), ''), split_part(user_email, '@', 1));
begin
    insert into public.profiles (id, name, avatar, email)
    values (
        user_id,
        full_name,
        coalesce(nullif(btrim(details ->> 'avatar'), ''), upper(left(full_name, 2))),
        user_email
    )
    on conflict (id) do nothing;
end $$;

create function private.on_new_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    perform private.create_profile(new.id, new.email, coalesce(new.raw_user_meta_data, '{}'));
    return new;
end $$;

-- Triggers fire in name order. "zz_" makes this one last, so if the database
-- already has its own profile trigger, this one just finds the row and stops.
create trigger zz_devlog_create_profile
    after insert on auth.users
    for each row execute function private.on_new_login();

-- ── "Last updated" times ────────────────────────────────────────────────────

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
    new.updated_at := now();
    return new;
end $$;

create trigger touch_updated_at before update on public.projects
    for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.bug_reports
    for each row execute function private.touch_updated_at();

-- ── Actions the app calls ───────────────────────────────────────────────────

create function public.create_office(office_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    me auth.users;
    new_office uuid;
begin
    select * into me from auth.users where id = auth.uid();
    if me.id is null then
        raise exception 'Please sign in first.';
    end if;
    if private.current_office_id() is not null then
        raise exception 'You already belong to an office.';
    end if;
    if char_length(btrim(coalesce(office_name, ''))) not between 1 and 80 then
        raise exception 'Please enter an office name of up to 80 characters.';
    end if;

    perform private.create_profile(me.id, me.email, coalesce(me.raw_user_meta_data, '{}'));
    insert into public.offices (name) values (btrim(office_name)) returning id into new_office;
    insert into public.office_members (office_id, user_id, is_admin) values (new_office, me.id, true);
    return new_office;
end $$;

create function public.join_office(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    me auth.users;
    invited_to uuid;
begin
    select * into me from auth.users where id = auth.uid();
    if me.id is null then
        raise exception 'Please sign in first.';
    end if;

    select office_id into invited_to from public.office_invites
    where code = btrim(invite_code) and expires_at > now();
    if invited_to is null then
        raise exception 'This invite link is not valid or has expired. Ask your office admin for a new one.';
    end if;

    if private.current_office_id() = invited_to then
        return invited_to;
    elsif private.current_office_id() is not null then
        raise exception 'You already belong to an office.';
    end if;

    perform private.create_profile(me.id, me.email, coalesce(me.raw_user_meta_data, '{}'));
    insert into public.office_members (office_id, user_id) values (invited_to, me.id)
    on conflict (office_id, user_id)
        do update set removed_at = null, is_admin = false, joined_at = now();
    return invited_to;
end $$;

create function public.renew_office_invite() returns public.office_invites
language plpgsql security definer set search_path = '' as $$
declare
    invite public.office_invites;
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can invite people.';
    end if;

    insert into public.office_invites (office_id, code, expires_at)
    values (
        private.current_office_id(),
        replace(gen_random_uuid()::text, '-', ''),
        now() + interval '7 days'
    )
    on conflict (office_id) do update set code = excluded.code, expires_at = excluded.expires_at
    returning * into invite;
    return invite;
end $$;

create function public.remove_office_member(member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can remove people.';
    end if;
    if member_id = auth.uid() then
        raise exception 'You cannot remove yourself.';
    end if;

    update public.office_members m set removed_at = now()
    where m.office_id = my_office
      and m.user_id = remove_office_member.member_id
      and m.removed_at is null;
    if not found then
        raise exception 'That person is not in your office.';
    end if;

    delete from public.project_members pm using public.projects p
    where p.id = pm.project_id
      and p.office_id = my_office
      and pm.member_id = remove_office_member.member_id;

    -- Cancel the invite link, or the person could use it to walk back in.
    delete from public.office_invites i where i.office_id = my_office;
end $$;

-- ── Access rules ────────────────────────────────────────────────────────────
-- Postgres combines rules with OR, so one leftover "everyone can read" rule
-- would open every office to all. Remove any old rules on these tables first.

do $$
declare
    old record;
begin
    for old in
        select policyname, tablename from pg_policies
        where schemaname = 'public'
          and tablename in ('profiles', 'projects', 'project_members',
                            'solution_entries', 'bug_reports', 'chat_messages')
    loop
        execute format('drop policy %I on public.%I', old.policyname, old.tablename);
    end loop;

    -- An older setup had a delete_user function that could delete anyone.
    -- The app does not use it, so stop people calling it.
    if to_regprocedure('public.delete_user(uuid)') is not null then
        revoke execute on function public.delete_user(uuid) from public, anon, authenticated;
    end if;
end $$;

alter table public.offices          enable row level security;
alter table public.office_members   enable row level security;
alter table public.office_invites   enable row level security;
alter table public.profiles         enable row level security;
alter table public.projects         enable row level security;
alter table public.project_members  enable row level security;
alter table public.solution_entries enable row level security;
alter table public.bug_reports      enable row level security;
alter table public.chat_messages    enable row level security;

revoke all on public.offices, public.office_members, public.office_invites, public.profiles,
    public.projects, public.project_members, public.solution_entries, public.bug_reports,
    public.chat_messages
    from public, anon, authenticated;

-- Updates are granted column by column. That is what stops someone from making
-- themselves admin, moving a project to another office or changing an author.
grant select, update (name)                       on public.offices          to authenticated;
grant select                                      on public.office_members   to authenticated;
grant select                                      on public.office_invites   to authenticated;
grant select, update (name, avatar, role, status) on public.profiles         to authenticated;
grant select, insert, delete                      on public.projects         to authenticated;
grant update (name, description, status, start_date, end_date) on public.projects to authenticated;
grant select, insert, delete                      on public.project_members  to authenticated;
grant select, insert, delete                      on public.solution_entries to authenticated;
grant update (status, title, module, error_message, explanation, code_snippet)
    on public.solution_entries to authenticated;
grant select, insert, delete                      on public.bug_reports      to authenticated;
grant update (title, description, steps_to_reproduce, expected_behavior, actual_behavior,
              severity, priority, status, module, assignee_id, screenshot_note)
    on public.bug_reports to authenticated;
grant select, insert                              on public.chat_messages    to authenticated;

create policy "See your own office" on public.offices for select to authenticated
    using (id = (select private.current_office_id()));
create policy "Admins rename their office" on public.offices for update to authenticated
    using (id = (select private.current_office_id()) and (select private.is_office_admin()));

create policy "See who is in your office" on public.office_members for select to authenticated
    using (office_id = (select private.current_office_id()));

create policy "Admins see the invite link" on public.office_invites for select to authenticated
    using (office_id = (select private.current_office_id()) and (select private.is_office_admin()));

create policy "See yourself and your office" on public.profiles for select to authenticated
    using (id = (select auth.uid()) or private.in_my_office(id));
create policy "Edit your own profile" on public.profiles for update to authenticated
    using (id = (select auth.uid()));

create policy "Office projects" on public.projects for all to authenticated
    using (office_id = (select private.current_office_id()))
    with check (office_id = (select private.current_office_id()));

create policy "Office project members" on public.project_members for all to authenticated
    using (private.project_in_my_office(project_id))
    with check (private.project_in_my_office(project_id) and private.in_my_office(member_id));

create policy "See office entries" on public.solution_entries for select to authenticated
    using (private.project_in_my_office(project_id));
create policy "Add entries as yourself" on public.solution_entries for insert to authenticated
    with check (author_id = (select auth.uid()) and private.project_in_my_office(project_id));
create policy "Edit office entries" on public.solution_entries for update to authenticated
    using (private.project_in_my_office(project_id));
create policy "Delete office entries" on public.solution_entries for delete to authenticated
    using (private.project_in_my_office(project_id));

create policy "See office bugs" on public.bug_reports for select to authenticated
    using (private.project_in_my_office(project_id));
create policy "Report bugs as yourself" on public.bug_reports for insert to authenticated
    with check (
        reported_by_id = (select auth.uid())
        and private.project_in_my_office(project_id)
        and (assignee_id is null or private.in_my_office(assignee_id))
    );
create policy "Edit office bugs" on public.bug_reports for update to authenticated
    using (private.project_in_my_office(project_id))
    with check (
        private.project_in_my_office(project_id)
        and (assignee_id is null or private.in_my_office(assignee_id))
    );
create policy "Delete office bugs" on public.bug_reports for delete to authenticated
    using (private.project_in_my_office(project_id));

create policy "See office chat" on public.chat_messages for select to authenticated
    using (private.project_in_my_office(project_id));
create policy "Chat as yourself" on public.chat_messages for insert to authenticated
    with check (author_id = (select auth.uid()) and private.project_in_my_office(project_id));

-- ── Who can call which function ─────────────────────────────────────────────

revoke execute on all functions in schema private from public;
grant execute on function
    private.current_office_id(), private.is_office_admin(),
    private.in_my_office(uuid), private.project_in_my_office(uuid)
    to authenticated, service_role;

revoke execute on function
    public.create_office(text), public.join_office(text),
    public.renew_office_invite(), public.remove_office_member(uuid)
    from public, anon;
grant execute on function
    public.create_office(text), public.join_office(text),
    public.renew_office_invite(), public.remove_office_member(uuid)
    to authenticated;
