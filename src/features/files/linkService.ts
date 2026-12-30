/**
 * linkService.ts
 * Links to files kept elsewhere, such as Google Docs or GitHub.
 */
import { changed, done, loadAll } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { ProjectLink } from "@/data/mockData";

export async function getLinks(): Promise<ProjectLink[]> {
    const rows = await loadAll((from, to) => supabase
        .from("links")
        .select("*")
        .order("created_at", { ascending: false }).order("id").range(from, to));
    return rows.map((row) => ({
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        url: row.url,
        pinned: row.pinned,
        addedById: row.added_by_id ?? undefined,
        issueId: row.issue_id ?? undefined,
        createdAt: new Date(row.created_at),
    }));
}

export const createLink = ({ id, projectId, title, url, pinned, issueId }: ProjectLink): Promise<void> =>
    done(supabase.from("links").insert({ id, project_id: projectId, title, url, pinned, issue_id: issueId ?? null }));

export const updateLink = ({ id, title, url, pinned, issueId }: ProjectLink): Promise<void> =>
    changed(supabase.from("links").update({ title, url, pinned, issue_id: issueId ?? null }, { count: "exact" }).eq("id", id));

export const deleteLink = (id: string): Promise<void> =>
    done(supabase.from("links").delete().eq("id", id));
