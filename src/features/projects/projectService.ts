/**
 * projectService.ts
 * Projects, the people on them, and their notes ("solution entries").
 * New rows are saved with the id the app gave them, so the screen and the
 * database always agree.
 */
import { format } from "date-fns";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Project, SolutionEntry, TeamMember } from "@/data/mockData";

type EntryRow = Database["public"]["Tables"]["solution_entries"]["Row"];

/** Stands in for an author until the office's people are known. */
const someone = (id: string): TeamMember =>
    ({ id, name: "Unknown", avatar: "?", status: "offline", role: "", email: "", password: "" });

const rowToEntry = (row: EntryRow): SolutionEntry => ({
    id: row.id,
    author: someone(row.author_id),
    status: row.status,
    title: row.title,
    module: row.module,
    errorMessage: row.error_message ?? undefined,
    explanation: row.explanation,
    codeSnippet: row.code_snippet ?? undefined,
    timestamp: new Date(row.created_at),
});

const entryToRow = (entry: SolutionEntry) => ({
    status: entry.status,
    title: entry.title,
    module: entry.module,
    error_message: entry.errorMessage ?? null,
    explanation: entry.explanation,
    code_snippet: entry.codeSnippet ?? null,
});

// ── Projects ──────────────────────────────────────────────────────────────────

/** Every project this person can open, newest first. */
export async function getProjects(): Promise<Project[]> {
    const { data, error } = await supabase
        .from("projects")
        .select("*, project_members(member_id, is_lead), solution_entries(*)")
        .order("created_at", { ascending: false });
    if (error) throw error;

    return data.map((row) => ({
        id: row.id,
        name: row.name,
        client: row.client,
        description: row.description,
        status: row.status,
        // Read as local time: a plain "2027-01-08" would mean midnight in London.
        startDate: new Date(`${row.start_date}T00:00`),
        endDate: row.end_date ? new Date(`${row.end_date}T00:00`) : undefined,
        memberIds: row.project_members.map((m) => m.member_id),
        leadIds: row.project_members.filter((m) => m.is_lead).map((m) => m.member_id),
        entries: row.solution_entries.map(rowToEntry),
    }));
}

/** Creates the project, or changes it if it exists. */
export async function saveProject(project: Project): Promise<void> {
    const { error } = await supabase.rpc("save_project", {
        project: project.id,
        project_name: project.name,
        project_client: project.client,
        project_description: project.description,
        project_status: project.status,
        starts: format(project.startDate, "yyyy-MM-dd"),
        ends: project.endDate ? format(project.endDate, "yyyy-MM-dd") : null,
        leads: project.leadIds,
        people: project.memberIds,
    });
    if (error) throw error;
}

export async function deleteProject(id: string): Promise<void> {
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw error;
}

// ── Notes ─────────────────────────────────────────────────────────────────────

export async function createEntry(projectId: string, entry: SolutionEntry): Promise<void> {
    const { error } = await supabase
        .from("solution_entries")
        .insert({ id: entry.id, project_id: projectId, author_id: entry.author.id, ...entryToRow(entry) });
    if (error) throw error;
}

export async function updateEntry(entry: SolutionEntry): Promise<void> {
    const { error } = await supabase.from("solution_entries").update(entryToRow(entry)).eq("id", entry.id);
    if (error) throw error;
}

export async function deleteEntry(id: string): Promise<void> {
    const { error } = await supabase.from("solution_entries").delete().eq("id", id);
    if (error) throw error;
}
