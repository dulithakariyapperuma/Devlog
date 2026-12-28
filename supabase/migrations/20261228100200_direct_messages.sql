-- 3 of 3: direct messages, and live updates for messages and entries.

create table public.direct_messages (
    id            uuid primary key default gen_random_uuid(),
    office_id     uuid not null default private.current_office_id()
                  references public.offices (id) on delete cascade,
    sender_id     uuid not null references public.profiles (id) on delete cascade,
    recipient_id  uuid not null references public.profiles (id) on delete cascade,
    text          text not null check (char_length(btrim(text)) between 1 and 4000),
    created_at    timestamptz not null default now(),
    read_at       timestamptz,
    check (sender_id <> recipient_id)
);

create index direct_messages_sender_idx    on public.direct_messages (sender_id, recipient_id, created_at);
create index direct_messages_recipient_idx on public.direct_messages (recipient_id, sender_id, created_at);

alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from public, anon, authenticated;
grant select, insert, update (read_at) on public.direct_messages to authenticated;

-- Only the two people in the conversation can read it. Admins cannot.
create policy "See your own messages" on public.direct_messages for select to authenticated
    using (
        office_id = (select private.current_office_id())
        and (select auth.uid()) in (sender_id, recipient_id)
    );
create policy "Message people in your office" on public.direct_messages for insert to authenticated
    with check (
        sender_id = (select auth.uid())
        and office_id = (select private.current_office_id())
        and private.in_my_office(recipient_id)
    );
create policy "Mark messages sent to you as read" on public.direct_messages for update to authenticated
    using (
        recipient_id = (select auth.uid())
        and office_id = (select private.current_office_id())
    );

-- Supabase sends live updates for the tables in this publication.
do $$
declare
    live_table text;
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        foreach live_table in array array['solution_entries', 'chat_messages', 'direct_messages'] loop
            if not exists (
                select 1 from pg_publication_tables
                where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = live_table
            ) then
                execute format('alter publication supabase_realtime add table public.%I', live_table);
            end if;
        end loop;
    end if;
end $$;
