-- 6 of 6: links on issues.
--
-- An issue almost always has something next to it: the screenshot, the log, the
-- client's email, the sheet with the failing rows. Until now those went in a
-- text field and nobody else could find them.
--
-- A link on an issue is an ordinary row in public.links with issue_id filled
-- in. So it keeps the project's own rules about who may see it, and it shows up
-- in Files with everything else — one place for the project's files, as before.

alter table public.links
    add column if not exists issue_id uuid references public.bug_reports (id) on delete set null;

-- Finding an issue's links is the common read, so give it an index.
create index if not exists links_issue_idx on public.links (issue_id) where issue_id is not null;

-- An issue and the link on it have to belong to the same project, or a link
-- could be hung off an issue in a project the person cannot open.
create or replace function private.link_issue_matches_project() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    issue_project uuid;
begin
    if new.issue_id is null then
        return new;
    end if;
    select b.project_id into issue_project from public.bug_reports b where b.id = new.issue_id;
    if issue_project is null or issue_project <> new.project_id then
        raise exception 'That issue belongs to another project.';
    end if;
    return new;
end $$;

drop trigger if exists link_issue_same_project on public.links;
create trigger link_issue_same_project before insert or update of issue_id, project_id on public.links
    for each row execute function private.link_issue_matches_project();

-- Everyone who can already add and edit a project's links can say which issue
-- one belongs to. No new access: the row itself is governed by the policies
-- that migration 4 put on public.links.
grant update (issue_id) on public.links to authenticated;
