-- 7 of 7: where the project's team already talks.
--
-- DevLog's own chat only reaches someone who has DevLog open. The team's phones
-- already buzz for Google Chat, WhatsApp, Slack or Teams, so the cheapest way
-- not to miss a message is to keep a link to that place on the project, where
-- everyone can find it.
--
-- This stores the link only. DevLog does not post to it: that needs a secret
-- the browser must never hold. See the README for how to add that later.

alter table public.projects
    add column if not exists chat_link text not null default ''
    check (chat_link = '' or (chat_link ~* '^https://' and char_length(chat_link) <= 500));

-- Anyone on the project can set it, the same as "Start here". It is a link the
-- whole team needs, not a setting only a lead should own.
create or replace function public.save_chat_link(project uuid, link text) returns void
language plpgsql security definer set search_path = '' as $$
declare
    tidy text := btrim(coalesce(link, ''));
begin
    if tidy <> '' and tidy !~* '^https://' then
        raise exception 'A chat link has to start with https://.';
    end if;
    update public.projects p set chat_link = tidy
    where p.id = project and p.id in (select private.my_projects());
    if not found then
        raise exception 'You can''t change this project.';
    end if;
end $$;

revoke execute on function public.save_chat_link(uuid, text) from public, anon;
grant execute on function public.save_chat_link(uuid, text) to authenticated;
