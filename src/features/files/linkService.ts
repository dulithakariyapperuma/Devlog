/**
 * linkService.ts
 * Links to files kept elsewhere, such as Google Docs or GitHub.
 */
import { supabase } from "@/lib/supabase";
import type { ProjectLink } from "@/data/mockData";

export async function getLinks(): Promise<ProjectLink[]> {
    const { data, error } = await supabase
        .from("links")
        .select("*")
        .order("created_at", { ascending: false });
    if (error) throw error;
    return data.map((row) => ({
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        url: row.url,
        addedById: row.added_by_id ?? undefined,
        createdAt: new Date(row.created_at),
    }));
}

export async function createLink({ id, projectId, title, url }: ProjectLink): Promise<void> {
    const { error } = await supabase.from("links").insert({ id, project_id: projectId, title, url });
    if (error) throw error;
}

export async function updateLink({ id, title, url }: ProjectLink): Promise<void> {
    const { error } = await supabase.from("links").update({ title, url }).eq("id", id);
    if (error) throw error;
}

export async function deleteLink(id: string): Promise<void> {
    const { error } = await supabase.from("links").delete().eq("id", id);
    if (error) throw error;
}
