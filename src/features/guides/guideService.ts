/**
 * guideService.ts
 * Steps that are kept to use again.
 */
import { changed, done, loadAll } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Guide } from "@/data/mockData";

export async function getGuides(): Promise<Guide[]> {
    const rows = await loadAll((from, to) => supabase
        .from("guides")
        .select("*")
        .order("created_at", { ascending: false }).order("id").range(from, to));
    return rows.map((row) => ({
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        details: row.details,
        steps: row.steps,
        createdById: row.created_by_id ?? undefined,
        createdAt: new Date(row.created_at),
    }));
}

export const createGuide = ({ id, projectId, title, details, steps }: Guide): Promise<void> =>
    done(supabase.from("guides").insert({ id, project_id: projectId, title, details, steps }));

export const updateGuide = ({ id, title, details, steps }: Guide): Promise<void> =>
    changed(supabase.from("guides").update({ title, details, steps }, { count: "exact" }).eq("id", id));

export const deleteGuide = (id: string): Promise<void> =>
    done(supabase.from("guides").delete().eq("id", id));
