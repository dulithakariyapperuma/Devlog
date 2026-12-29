-- 5 of 5: project logins, two-step sign-in, and handing work over.
--
-- 1. Two-step sign-in: whoever turned it on must enter their code before the
--    database shows them anything. Logins can't be opened without it.
-- 2. Logins: encrypted by Supabase Vault, opened only by the people on their
--    list, with every opening written down.
-- 3. Guides (steps to use again), a "how to start" text, and pinned links.
-- 4. Teams, more than one admin, and leaving an office.
-- 5. Notifications.

do $$
begin
    if not exists (select 1 from pg_namespace where nspname = 'vault') then
        create extension supabase_vault cascade;
    end if;
end $$;

-- ── Two-step sign-in ────────────────────────────────────────────────────────

-- True when this person typed the code from their phone while signing in.
create function private.passed_two_step() returns boolean
language sql stable set search_path = '' as $$
    select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

-- False for someone who turned on two-step sign-in but only gave a password.
create function private.fully_signed_in() returns boolean
language sql stable security definer set search_path = '' as $$
    select private.passed_two_step() or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
    )
$$;

-- Every access rule goes through these two, so the check covers everything.
create or replace function private.current_office_id() returns uuid
language sql stable security definer set search_path = '' as $$
    select office_id from public.office_members
    where user_id = auth.uid() and removed_at is null and private.fully_signed_in()
$$;

create or replace function private.is_office_admin() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.office_members
        where user_id = auth.uid() and removed_at is null and is_admin and private.fully_signed_in()
    )
$$;

create function private.can_manage_project(project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select project in (select private.my_projects()) and (
        private.is_office_admin()
        or exists (
            select 1 from public.project_members m
            where m.project_id = project and m.member_id = auth.uid() and m.is_lead
        )
    )
$$;

-- Whether somebody else can open a project: they are on it, or an office admin.
create function private.is_on_project(person uuid, project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1
        from public.projects p
        join public.office_members o
            on o.office_id = p.office_id and o.user_id = person and o.removed_at is null
        where p.id = project
          and (o.is_admin or exists (
              select 1 from public.project_members m
              where m.project_id = p.id and m.member_id = person
          ))
    )
$$;

-- ── Tables ──────────────────────────────────────────────────────────────────

alter table public.projects add column start_here text not null default ''
    check (char_length(start_here) <= 20000);
alter table public.links add column pinned boolean not null default false;

-- Steps that worked once, kept so the next task can start from them.
create table public.guides (
    id             uuid primary key default gen_random_uuid(),
    project_id     uuid not null references public.projects (id) on delete cascade,
    title          text not null check (char_length(btrim(title)) between 1 and 200),
    details        text not null default '',
    steps          text[] not null check (cardinality(steps) between 1 and 200),
    created_by_id  uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at     timestamptz not null default now()
);
create index guides_project_idx on public.guides (project_id);

-- The username, password and notes are one encrypted secret in Supabase Vault.
-- This table holds only what everyone on the project may see.
create table public.logins (
    id                   uuid primary key default gen_random_uuid(),
    project_id           uuid not null references public.projects (id) on delete cascade,
    name                 text not null check (char_length(btrim(name)) between 1 and 120),
    url                  text not null default ''
                         check (url = '' or (url ~* '^https?://' and char_length(url) <= 2000)),
    kind                 text not null default 'staging' check (kind in ('test', 'staging', 'live')),
    for_everyone         boolean not null default false,
    secret_id            uuid not null,
    password_changed_at  timestamptz not null default now(),
    change_by            date,
    change_reason        text not null default '',
    created_by_id        uuid references public.profiles (id) on delete set null,
    created_at           timestamptz not null default now(),
    unique (id, project_id)
);
create index logins_project_idx on public.logins (project_id);

create table public.login_access (
    login_id     uuid not null,
    project_id   uuid not null,
    person_id    uuid not null references public.profiles (id) on delete cascade,
    added_by_id  uuid references public.profiles (id) on delete set null,
    added_at     timestamptz not null default now(),
    primary key (login_id, person_id),
    foreign key (login_id, project_id) references public.logins (id, project_id) on delete cascade
);
create index login_access_person_idx on public.login_access (person_id);

-- No foreign key on login_id: the history outlives the login.
create table public.login_history (
    id           uuid primary key default gen_random_uuid(),
    project_id   uuid not null references public.projects (id) on delete cascade,
    login_id     uuid not null,
    login_name   text not null,
    person_id    uuid references public.profiles (id) on delete set null,
    action       text not null check (action in
                 ('created', 'opened', 'changed', 'deleted', 'shared', 'unshared', 'shared-all', 'unshared-all')),
    about_id     uuid references public.profiles (id) on delete set null,
    created_at   timestamptz not null default now()
);
create index login_history_login_idx  on public.login_history (login_id, created_at desc);
create index login_history_person_idx on public.login_history (person_id, login_id);

alter table public.task_needs add column login_id uuid;
do $$
declare
    old_check record;
begin
    for old_check in
        select conname from pg_constraint
        where conrelid = 'public.task_needs'::regclass and contype = 'c'
    loop
        execute format('alter table public.task_needs drop constraint %I', old_check.conname);
    end loop;
end $$;
alter table public.task_needs
    add constraint task_needs_one_thing check (num_nonnulls(link_id, entry_id, login_id) = 1),
    add unique (task_id, login_id),
    add foreign key (login_id, project_id) references public.logins (id, project_id) on delete cascade;
create index task_needs_login_idx on public.task_needs (login_id);

create table public.teams (
    id          uuid primary key default gen_random_uuid(),
    office_id   uuid not null references public.offices (id) on delete cascade,
    name        text not null check (char_length(btrim(name)) between 1 and 60),
    created_at  timestamptz not null default now()
);
create unique index teams_name_idx on public.teams (office_id, lower(btrim(name)));

create table public.team_members (
    team_id    uuid not null references public.teams (id) on delete cascade,
    person_id  uuid not null references public.profiles (id) on delete cascade,
    primary key (team_id, person_id)
);
create index team_members_person_idx on public.team_members (person_id);

create table public.notifications (
    id          uuid primary key default gen_random_uuid(),
    office_id   uuid not null references public.offices (id) on delete cascade,
    person_id   uuid not null references public.profiles (id) on delete cascade,
    actor_id    uuid references public.profiles (id) on delete set null,
    kind        text not null check (kind in
                ('task-given', 'task-done', 'bug-given', 'bug-fixed', 'project-added',
                 'login-shared', 'login-asked', 'made-admin', 'two-step-reset')),
    project_id  uuid references public.projects (id) on delete cascade,
    item_id     uuid, -- the task, bug or login
    title       text not null default '',
    created_at  timestamptz not null default now(),
    read_at     timestamptz
);
create index notifications_person_idx on public.notifications (person_id, created_at desc);
create index notifications_item_idx   on public.notifications (item_id);

-- ── Notifications ───────────────────────────────────────────────────────────

-- Nobody is told about what they did themselves.
create function private.notify(person uuid, what text, project uuid, item uuid, about text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if person is null or person is not distinct from auth.uid() then
        return;
    end if;
    delete from public.notifications n
    where n.person_id = person and n.created_at < now() - interval '60 days';

    insert into public.notifications (office_id, person_id, actor_id, kind, project_id, item_id, title)
    select o.office_id, person, auth.uid(), what, project, item, about
    from public.office_members o
    where o.user_id = person and o.removed_at is null
      -- Asking twice for the same thing shows one message until it is read.
      and not exists (
          select 1 from public.notifications n
          where n.person_id = person and n.kind = what and n.item_id = item
            and n.actor_id = auth.uid() and n.read_at is null
      );
end $$;

create function private.on_task_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id then
        perform private.notify(new.assignee_id, 'task-given', new.project_id, new.id, new.title);
    end if;
    if tg_op = 'UPDATE' and new.status = 'done' and old.status <> 'done' then
        perform private.notify(new.created_by_id, 'task-done', new.project_id, new.id, new.title);
    end if;
    return null;
end $$;
create trigger on_task_change after insert or update on public.tasks
    for each row execute function private.on_task_change();

create function private.on_bug_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id then
        perform private.notify(new.assignee_id, 'bug-given', new.project_id, new.id, new.title);
    end if;
    if tg_op = 'UPDATE' and new.status = 'resolved' and old.status <> 'resolved' then
        perform private.notify(new.reported_by_id, 'bug-fixed', new.project_id, new.id, new.title);
    end if;
    return null;
end $$;
create trigger on_bug_change after insert or update on public.bug_reports
    for each row execute function private.on_bug_change();

create function private.on_project_member_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    perform private.notify(new.member_id, 'project-added', new.project_id, new.project_id,
        (select name from public.projects where id = new.project_id));
    return null;
end $$;
create trigger on_project_member_added after insert on public.project_members
    for each row execute function private.on_project_member_added();

-- A notification must not lead to something that is gone.
create function private.forget_notifications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    delete from public.notifications where item_id = old.id;
    return null;
end $$;
create trigger forget_notifications after delete on public.tasks
    for each row execute function private.forget_notifications();
create trigger forget_notifications after delete on public.bug_reports
    for each row execute function private.forget_notifications();

-- ── Logins ──────────────────────────────────────────────────────────────────

create function private.can_open_login(login uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.logins l
        where l.id = login
          and l.project_id in (select private.my_projects())
          and (
              exists (
                  select 1 from public.login_access a
                  where a.login_id = l.id and a.person_id = auth.uid()
              )
              or (l.for_everyone and exists (
                  select 1 from public.project_members m
                  where m.project_id = l.project_id and m.member_id = auth.uid()
              ))
          )
    )
$$;

create function private.require_two_step() returns void
language plpgsql stable set search_path = '' as $$
begin
    if not private.passed_two_step() then
        raise exception 'Turn on two-step sign-in first. You need it to use saved logins.';
    end if;
end $$;

create function private.write_history(login public.logins, what text, about uuid default null) returns void
language sql security definer set search_path = '' as $$
    insert into public.login_history (project_id, login_id, login_name, person_id, action, about_id)
    values (login.project_id, login.id, login.name, auth.uid(), what, about)
$$;

-- Puts one person on a login's list, or takes them off it.
create function private.set_login_access(login public.logins, person uuid, allow boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if allow then
        if not private.is_on_project(person, login.project_id) then
            raise exception 'Someone you picked is not on this project. Add them to it first.';
        end if;
        insert into public.login_access (login_id, project_id, person_id, added_by_id)
        values (login.id, login.project_id, person, auth.uid())
        on conflict do nothing;
        if found then
            perform private.write_history(login, 'shared', person);
            perform private.notify(person, 'login-shared', login.project_id, login.id, login.name);
        end if;
    else
        delete from public.login_access a where a.login_id = login.id and a.person_id = person;
        if found then
            perform private.write_history(login, 'unshared', person);
        end if;
    end if;
end $$;

-- Sets who can open a login. Someone always has to be able to.
create function private.set_login_people(login public.logins, everyone boolean, people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
    person uuid;
begin
    people := array(select distinct p from unnest(coalesce(people, '{}')) as p where p is not null);
    if login.for_everyone is distinct from everyone then
        update public.logins l set for_everyone = everyone where l.id = login.id;
        perform private.write_history(login, case when everyone then 'shared-all' else 'unshared-all' end);
    end if;
    foreach person in array people loop
        perform private.set_login_access(login, person, true);
    end loop;
    for person in select a.person_id from public.login_access a
                  where a.login_id = login.id and a.person_id <> all (people) loop
        perform private.set_login_access(login, person, false);
    end loop;
    if not everyone and cardinality(people) = 0 then
        raise exception 'Choose at least one person who can open this login.';
    end if;
end $$;

-- Adds a login, or changes one you can open. "everyone" and "people" say who
-- can open a new login. Later that changes only through set_login_people.
create function public.save_login(
    login uuid, project uuid, login_name text, login_url text, login_kind text, reminder date,
    secret jsonb, everyone boolean default false, people uuid[] default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
    saved public.logins;
begin
    perform private.require_two_step();
    if char_length(btrim(coalesce(login_name, ''))) not between 1 and 120 then
        raise exception 'Please enter a name of up to 120 characters.';
    end if;
    if coalesce(secret ->> 'password', '') = '' then
        raise exception 'Please enter the password or key.';
    end if;
    if char_length(secret::text) > 20000 then
        raise exception 'This is too long to save as a login.';
    end if;

    select * into saved from public.logins l where l.id = login for update;
    if not found then
        if project is null or project not in (select private.my_projects()) then
            raise exception 'You can''t add a login to this project.';
        end if;
        insert into public.logins (id, project_id, name, url, kind, secret_id, change_by, created_by_id)
        values (login, project, btrim(login_name), coalesce(login_url, ''), login_kind,
                vault.create_secret('{}', null, 'DevLog login'), reminder, auth.uid())
        returning * into saved;
        -- create_secret first writes its text unencrypted, which stays in the
        -- database's own log for a while. update_secret only writes it encrypted.
        perform vault.update_secret(saved.secret_id, secret::text);
        perform private.write_history(saved, 'created');
        -- Whoever typed the password knows it, so the list says so.
        perform private.set_login_people(saved, coalesce(everyone, false), coalesce(people, '{}') || auth.uid());
        return;
    end if;

    if not private.can_open_login(login) then
        raise exception 'You are not on this login''s list.';
    end if;
    -- The clock starts again only for a really new password.
    if secret ->> 'password' is distinct from (
        select d.decrypted_secret::jsonb ->> 'password' from vault.decrypted_secrets d where d.id = saved.secret_id
    ) then
        update public.logins l set password_changed_at = now(), change_reason = '' where l.id = login;
        perform private.write_history(saved, 'changed');
    end if;
    perform vault.update_secret(saved.secret_id, secret::text);
    update public.logins l
    set name = btrim(login_name), url = coalesce(login_url, ''), kind = login_kind, change_by = reminder,
        change_reason = case when l.change_by is distinct from reminder then '' else l.change_reason end
    where l.id = login;
end $$;

-- Leads and admins choose who can open a login. They can add themselves this
-- way too, and the history shows that they did.
create function public.set_login_people(login uuid, everyone boolean, people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
    saved public.logins;
begin
    perform private.require_two_step();
    select * into saved from public.logins l where l.id = login for update;
    if not found or not private.can_manage_project(saved.project_id) then
        raise exception 'Only the project lead or an office admin can choose who opens this login.';
    end if;
    perform private.set_login_people(saved, everyone, people);
end $$;

-- The only way to read a password. It is written down each time.
create function public.open_login(login uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    saved public.logins;
    secret jsonb;
begin
    perform private.require_two_step();
    if not private.can_open_login(login) then
        raise exception 'You are not on this login''s list. Ask the project lead to add you.';
    end if;
    select * into saved from public.logins l where l.id = login;
    select d.decrypted_secret::jsonb into secret from vault.decrypted_secrets d where d.id = saved.secret_id;
    if secret is null then
        raise exception 'This login could not be read. Please save it again.';
    end if;
    perform private.write_history(saved, 'opened');
    return secret;
end $$;

create function public.delete_login(login uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
    saved public.logins;
begin
    select * into saved from public.logins l where l.id = login for update;
    if not found or not (
        private.can_manage_project(saved.project_id)
        or (saved.created_by_id = auth.uid() and private.can_open_login(login))
    ) then
        raise exception 'Only the project lead, an office admin or the person who added this login can delete it.';
    end if;
    perform private.write_history(saved, 'deleted');
    delete from public.logins l where l.id = login;
end $$;

-- Tells the project's leads that someone needs a login. Without a lead, it
-- tells the office admins.
create function public.ask_for_login(login uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
    saved public.logins;
    person uuid;
begin
    select * into saved from public.logins l where l.id = login;
    if not found or saved.project_id not in (select private.my_projects()) then
        raise exception 'This login is gone.';
    end if;
    for person in
        select m.member_id from public.project_members m where m.project_id = saved.project_id and m.is_lead
        union
        select o.user_id from public.office_members o
        where o.office_id = private.current_office_id() and o.is_admin and o.removed_at is null
          and not exists (
              select 1 from public.project_members m
              where m.project_id = saved.project_id and m.is_lead and m.member_id <> auth.uid()
          )
    loop
        perform private.notify(person, 'login-asked', saved.project_id, saved.id, saved.name);
    end loop;
end $$;

-- Deleting a login, its project or the whole office also deletes the secret.
create function private.delete_secret() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    delete from vault.secrets where id = old.secret_id;
    delete from public.notifications where item_id = old.id;
    return null;
end $$;
create trigger delete_secret after delete on public.logins
    for each row execute function private.delete_secret();

-- Taking someone off a project takes them off its logins too. Otherwise they
-- would get them back, unnoticed, when added again later.
create function private.close_logins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    delete from public.login_access a
    where a.project_id = old.project_id and a.person_id = old.member_id
      and not private.is_on_project(old.member_id, old.project_id);
    return null;
end $$;
create trigger close_logins after delete on public.project_members
    for each row execute function private.close_logins();

-- Logins whose present password this person has seen or typed. Admins only.
create function public.logins_known_by(person uuid)
returns table (login_id uuid, project_id uuid, login_name text, project_name text, last_opened timestamptz)
language sql stable security definer set search_path = '' as $$
    select l.id, l.project_id, l.name, p.name, max(h.created_at)
    from public.logins l
    join public.projects p on p.id = l.project_id
    join public.login_history h
        on h.login_id = l.id and h.person_id = person
       and h.action in ('created', 'opened', 'changed') and h.created_at >= l.password_changed_at
    where private.is_office_admin() and p.office_id = private.current_office_id()
    group by l.id, p.name
    order by p.name, l.name
$$;

-- ── Guides and "how to start" ───────────────────────────────────────────────

-- Everyone on the project can improve this text, not only its lead.
create function public.save_start_here(project uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.projects p set start_here = btrim(coalesce(words, ''))
    where p.id = project and p.id in (select private.my_projects());
    if not found then
        raise exception 'You can''t change this project.';
    end if;
end $$;

-- ── Teams ───────────────────────────────────────────────────────────────────

-- Creates or changes a team together with its people, all or nothing.
create function public.save_team(team uuid, team_name text, people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can change teams.';
    end if;
    if char_length(btrim(coalesce(team_name, ''))) not between 1 and 60 then
        raise exception 'Please enter a team name of up to 60 characters.';
    end if;
    if exists (
        select 1 from public.teams t
        where t.office_id = my_office and t.id <> team and lower(btrim(t.name)) = lower(btrim(team_name))
    ) then
        raise exception 'There is already a team with this name.';
    end if;

    insert into public.teams as t (id, office_id, name) values (team, my_office, btrim(team_name))
    on conflict (id) do update set name = excluded.name where t.office_id = my_office;
    if not found then
        raise exception 'This team is not in your office.';
    end if;

    delete from public.team_members m where m.team_id = team and m.person_id <> all (coalesce(people, '{}'));
    insert into public.team_members (team_id, person_id)
    select team, o.user_id from public.office_members o
    where o.office_id = my_office and o.removed_at is null and o.user_id = any (people)
    on conflict do nothing;
end $$;

-- ── Admins, and leaving ─────────────────────────────────────────────────────

create function public.set_office_admin(member_id uuid, make_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can do this.';
    end if;
    -- One change at a time, so two admins can't remove each other at once.
    perform 1 from public.offices o where o.id = my_office for update;

    if not make_admin and not exists (
        select 1 from public.office_members m
        where m.office_id = my_office and m.removed_at is null and m.is_admin
          and m.user_id <> set_office_admin.member_id
    ) then
        raise exception 'An office needs at least one admin. Make someone else an admin first.';
    end if;

    update public.office_members m set is_admin = make_admin
    where m.office_id = my_office and m.user_id = set_office_admin.member_id and m.removed_at is null;
    if not found then
        raise exception 'That person is not in your office.';
    end if;

    if make_admin then
        perform private.notify(member_id, 'made-admin', null, my_office, '');
    else
        -- They now see only their own projects, so only those logins too.
        delete from public.login_access a
        where a.person_id = set_office_admin.member_id
          and not private.is_on_project(a.person_id, a.project_id);
    end if;
end $$;

-- Ends someone's time in the office: hands over their open work, marks the
-- logins they know, and takes away every kind of access.
create function private.end_membership(office uuid, person uuid, hand_over_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.logins l
    set change_by = current_date,
        change_reason = (select name from public.profiles where id = person) || ' left the office and knows this password.'
    from public.projects p
    where p.id = l.project_id and p.office_id = office
      and exists (
          select 1 from public.login_history h
          where h.login_id = l.id and h.person_id = person
            and h.action in ('created', 'opened', 'changed') and h.created_at >= l.password_changed_at
      );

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
    delete from public.login_access a using public.projects p
    where p.id = a.project_id and p.office_id = office and a.person_id = person;
    delete from public.team_members m using public.teams t
    where t.id = m.team_id and t.office_id = office and m.person_id = person;

    -- Cancel the invite link, or the person could use it to walk back in.
    delete from public.office_invites i where i.office_id = office;
end $$;

drop function public.remove_office_member(uuid);
create function public.remove_office_member(member_id uuid, hand_over_to uuid default null) returns void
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
    if not exists (
        select 1 from public.office_members m
        where m.office_id = my_office and m.removed_at is null and m.user_id = remove_office_member.member_id
    ) then
        raise exception 'That person is not in your office.';
    end if;
    if hand_over_to is not null and (hand_over_to = member_id or not exists (
        select 1 from public.office_members m
        where m.office_id = my_office and m.removed_at is null and m.user_id = hand_over_to
    )) then
        raise exception 'Choose someone who is still in the office for the open work.';
    end if;
    perform private.end_membership(my_office, member_id, hand_over_to);
end $$;

-- Leaves the office. When the last person goes, the office and everything in it
-- is deleted, because nobody could ever open it again.
create function public.leave_office() returns void
language plpgsql security definer set search_path = '' as $$
declare
    my_office uuid := private.current_office_id();
begin
    if my_office is null then
        raise exception 'You are not in an office.';
    end if;
    perform 1 from public.offices o where o.id = my_office for update;

    if not exists (
        select 1 from public.office_members m
        where m.office_id = my_office and m.removed_at is null and m.user_id <> auth.uid()
    ) then
        delete from public.offices o where o.id = my_office;
        return;
    end if;
    if private.is_office_admin() and not exists (
        select 1 from public.office_members m
        where m.office_id = my_office and m.removed_at is null and m.is_admin and m.user_id <> auth.uid()
    ) then
        raise exception 'You are the only admin. Make someone else an admin first.';
    end if;
    perform private.end_membership(my_office, auth.uid(), null);
end $$;

-- For someone who lost their phone. They still need their password to sign in.
create function public.reset_two_step(member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if not private.is_office_admin() then
        raise exception 'Only an office admin can do this.';
    end if;
    perform private.require_two_step();
    if member_id = auth.uid() then
        raise exception 'Change your own two-step sign-in on your account page.';
    end if;
    if not exists (
        select 1 from public.office_members m
        where m.office_id = private.current_office_id() and m.removed_at is null
          and m.user_id = reset_two_step.member_id
    ) then
        raise exception 'That person is not in your office.';
    end if;
    delete from auth.mfa_factors f where f.user_id = reset_two_step.member_id;
    perform private.notify(member_id, 'two-step-reset', null, null, '');
end $$;

-- ── Access rules ────────────────────────────────────────────────────────────

alter table public.guides        enable row level security;
alter table public.logins        enable row level security;
alter table public.login_access  enable row level security;
alter table public.login_history enable row level security;
alter table public.teams         enable row level security;
alter table public.team_members  enable row level security;
alter table public.notifications enable row level security;

revoke all on public.guides, public.logins, public.login_access, public.login_history,
    public.teams, public.team_members, public.notifications
    from public, anon, authenticated;

grant select, insert, delete          on public.guides        to authenticated;
grant update (title, details, steps)  on public.guides        to authenticated;
grant update (pinned)                 on public.links         to authenticated;
-- Logins change only through the functions above. secret_id is left out here.
grant select (id, project_id, name, url, kind, for_everyone, password_changed_at,
              change_by, change_reason, created_by_id, created_at)
    on public.logins to authenticated;
grant select                          on public.login_access  to authenticated;
grant select                          on public.login_history to authenticated;
grant select, delete                  on public.teams         to authenticated;
grant select                          on public.team_members  to authenticated;
grant select, update (read_at)        on public.notifications to authenticated;

create policy "See project guides" on public.guides for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Add guides as yourself" on public.guides for insert to authenticated
    with check (created_by_id = (select auth.uid()) and project_id in (select private.my_projects()));
create policy "Edit project guides" on public.guides for update to authenticated
    using (project_id in (select private.my_projects()));
create policy "Delete project guides" on public.guides for delete to authenticated
    using (project_id in (select private.my_projects()));

create policy "See which logins a project has" on public.logins for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "See who can open a login" on public.login_access for select to authenticated
    using (project_id in (select private.my_projects()));
create policy "Leads and people on the list see the history" on public.login_history for select to authenticated
    using (private.can_manage_project(project_id) or private.can_open_login(login_id));

create policy "See your office's teams" on public.teams for select to authenticated
    using (office_id = (select private.current_office_id()));
create policy "Admins delete teams" on public.teams for delete to authenticated
    using (office_id = (select private.current_office_id()) and (select private.is_office_admin()));
create policy "See who is in a team" on public.team_members for select to authenticated
    using (team_id in (select id from public.teams));

create policy "See your own notifications" on public.notifications for select to authenticated
    using (
        person_id = (select auth.uid())
        and office_id = (select private.current_office_id())
        and (project_id is null or project_id in (select private.my_projects()))
    );
create policy "Mark your own notifications as read" on public.notifications for update to authenticated
    using (person_id = (select auth.uid()) and office_id = (select private.current_office_id()));

revoke execute on all functions in schema private from public;
grant execute on function private.can_manage_project(uuid), private.can_open_login(uuid)
    to authenticated, service_role;

do $$
declare
    action text;
begin
    foreach action in array array[
        'save_login(uuid, uuid, text, text, text, date, jsonb, boolean, uuid[])',
        'set_login_people(uuid, boolean, uuid[])', 'open_login(uuid)', 'delete_login(uuid)', 'ask_for_login(uuid)',
        'logins_known_by(uuid)', 'save_start_here(uuid, text)', 'save_team(uuid, text, uuid[])',
        'set_office_admin(uuid, boolean)', 'remove_office_member(uuid, uuid)', 'leave_office()', 'reset_two_step(uuid)'
    ] loop
        execute format('revoke execute on function public.%s from public, anon', action);
        execute format('grant execute on function public.%s to authenticated', action);
    end loop;
end $$;

-- ── Live updates ────────────────────────────────────────────────────────────

do $$
declare
    live_table text;
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        foreach live_table in array array[
            'offices', 'office_members', 'guides', 'logins', 'login_access', 'teams', 'team_members', 'notifications'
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
