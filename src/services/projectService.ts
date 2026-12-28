/**
 * projectService.ts
 * CRUD operations for Projects, their memberships and their solution entries.
 */
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Project, SolutionEntry, TeamMember } from "@/data/mockData";

type EntryRow = Database["public"]["Tables"]["solution_entries"]["Row"];
type ProjectDetails = Pick<Project, "name" | "description" | "status" | "startDate" | "endDate">;
type EntryDetails = Omit<SolutionEntry, "id" | "author" | "timestamp">;

// ── Helpers ───────────────────────────────────────────────────────────────────

function rowToEntry(row: EntryRow, author: TeamMember): SolutionEntry {
    return {
        id: row.id,
        author,
        status: row.status,
        title: row.title,
        module: row.module,
        errorMessage: row.error_message ?? undefined,
        explanation: row.explanation,
        codeSnippet: row.code_snippet ?? undefined,
        timestamp: new Date(row.created_at),
    };
}

const toDay = (date: Date) => date.toISOString().split("T")[0];

const projectToRow = (data: ProjectDetails) => ({
    name: data.name,
    description: data.description,
    status: data.status,
    start_date: toDay(data.startDate),
    end_date: data.endDate ? toDay(data.endDate) : null,
});

const entryToRow = (data: EntryDetails) => ({
    status: data.status,
    title: data.title,
    module: data.module,
    error_message: data.errorMessage ?? null,
    explanation: data.explanation,
    code_snippet: data.codeSnippet ?? null,
});

function unknownMember(id: string): TeamMember {
    return { id, name: "Unknown", avatar: "?", status: "offline", role: "", email: "", password: "" };
}

// ── Projects ──────────────────────────────────────────────────────────────────

export async function getProjects(membersMap: Map<string, TeamMember>): Promise<Project[]> {
    const { data, error } = await supabase
        .from("projects")
        .select("*, project_members(member_id), solution_entries(*)")
        .order("created_at", { ascending: false });
    if (error) throw error;

    return data.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        status: row.status,
        startDate: new Date(row.start_date),
        endDate: row.end_date ? new Date(row.end_date) : undefined,
        memberIds: row.project_members.map((pm) => pm.member_id),
        entries: row.solution_entries.map((e) =>
            rowToEntry(e, membersMap.get(e.author_id) ?? unknownMember(e.author_id))
        ),
        groupMessages: [], // loaded separately per project when chat is opened
    }));
}

async function addProjectMembers(projectId: string, memberIds: string[]): Promise<void> {
    if (memberIds.length === 0) return;
    const { error } = await supabase
        .from("project_members")
        .insert(memberIds.map((id) => ({ project_id: projectId, member_id: id })));
    if (error) throw error;
}

export async function createProject(details: ProjectDetails, memberIds: string[]): Promise<Project> {
    const { data: row, error } = await supabase
        .from("projects")
        .insert(projectToRow(details))
        .select()
        .single();
    if (error) throw error;
    await addProjectMembers(row.id, memberIds);
    return { ...details, id: row.id, memberIds, entries: [], groupMessages: [] };
}

export async function updateProject(id: string, details: ProjectDetails, memberIds: string[]): Promise<void> {
    const { error } = await supabase.from("projects").update(projectToRow(details)).eq("id", id);
    if (error) throw error;

    const { error: clearError } = await supabase.from("project_members").delete().eq("project_id", id);
    if (clearError) throw clearError;
    await addProjectMembers(id, memberIds);
}

export async function deleteProject(id: string): Promise<void> {
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw error;
}

// ── Solution Entries ──────────────────────────────────────────────────────────

/** Saves the entry and returns it with the id the database gave it. */
export async function createEntry(
    projectId: string,
    author: TeamMember,
    data: EntryDetails
): Promise<SolutionEntry> {
    const { data: row, error } = await supabase
        .from("solution_entries")
        .insert({ project_id: projectId, author_id: author.id, ...entryToRow(data) })
        .select()
        .single();
    if (error) throw error;
    return rowToEntry(row, author);
}

export async function updateEntry(id: string, data: EntryDetails): Promise<void> {
    const { error } = await supabase.from("solution_entries").update(entryToRow(data)).eq("id", id);
    if (error) throw error;
}

export async function deleteEntry(id: string): Promise<void> {
    const { error } = await supabase.from("solution_entries").delete().eq("id", id);
    if (error) throw error;
}
