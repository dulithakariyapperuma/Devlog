/**
 * bugService.ts
 * CRUD for bug reports.
 */
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { BugReport } from "@/data/mockData";

type BugRow = Database["public"]["Tables"]["bug_reports"]["Row"];
type BugUpdate = Database["public"]["Tables"]["bug_reports"]["Update"];

/** The parts of a bug that can change after it is filed. */
export type BugPatch = Partial<Omit<BugReport, "id" | "projectId" | "reportedById" | "timestamp" | "updatedAt">>;

function rowToBug(row: BugRow): BugReport {
    return {
        id: row.id,
        title: row.title,
        description: row.description,
        stepsToReproduce: row.steps_to_reproduce ?? undefined,
        expectedBehavior: row.expected_behavior ?? undefined,
        actualBehavior: row.actual_behavior ?? undefined,
        severity: row.severity,
        priority: row.priority,
        status: row.status,
        projectId: row.project_id,
        module: row.module,
        assigneeId: row.assignee_id ?? undefined,
        reportedById: row.reported_by_id,
        screenshotNote: row.screenshot_note ?? undefined,
        timestamp: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
    };
}

const COLUMNS: Record<keyof BugPatch, keyof BugUpdate> = {
    title: "title",
    description: "description",
    stepsToReproduce: "steps_to_reproduce",
    expectedBehavior: "expected_behavior",
    actualBehavior: "actual_behavior",
    severity: "severity",
    priority: "priority",
    status: "status",
    module: "module",
    assigneeId: "assignee_id",
    screenshotNote: "screenshot_note",
};

/**
 * Only the fields present in the patch are sent, so changing a bug's status
 * leaves everything else alone. A field set to undefined is cleared.
 */
export function patchToRow(patch: BugPatch): BugUpdate {
    return Object.fromEntries(
        Object.entries(patch).map(([key, value]) => [COLUMNS[key as keyof BugPatch], value ?? null])
    );
}

export async function getBugReports(): Promise<BugReport[]> {
    const { data, error } = await supabase
        .from("bug_reports")
        .select("*")
        .order("created_at", { ascending: false });
    if (error) throw error;
    return data.map(rowToBug);
}

export async function createBugReport(
    bug: Omit<BugReport, "id" | "timestamp" | "updatedAt">
): Promise<BugReport> {
    const { data, error } = await supabase
        .from("bug_reports")
        .insert({
            title: bug.title,
            description: bug.description,
            steps_to_reproduce: bug.stepsToReproduce ?? null,
            expected_behavior: bug.expectedBehavior ?? null,
            actual_behavior: bug.actualBehavior ?? null,
            severity: bug.severity,
            priority: bug.priority,
            status: bug.status,
            project_id: bug.projectId,
            module: bug.module,
            assignee_id: bug.assigneeId ?? null,
            reported_by_id: bug.reportedById,
            screenshot_note: bug.screenshotNote ?? null,
        })
        .select()
        .single();
    if (error) throw error;
    return rowToBug(data);
}

export async function updateBugReport(id: string, patch: BugPatch): Promise<void> {
    const { error } = await supabase.from("bug_reports").update(patchToRow(patch)).eq("id", id);
    if (error) throw error;
}

export async function deleteBugReport(id: string): Promise<void> {
    const { error } = await supabase.from("bug_reports").delete().eq("id", id);
    if (error) throw error;
}
