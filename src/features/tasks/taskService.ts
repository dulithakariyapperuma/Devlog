/**
 * taskService.ts
 * Tasks, their steps, and what they need.
 */
import { changed, done, loadAll } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Task, TaskNeed, TaskStep } from "@/data/mockData";

type Tables = Database["public"]["Tables"];
type TaskRow = Tables["tasks"]["Row"] & {
    task_steps: Tables["task_steps"]["Row"][];
    task_needs: Tables["task_needs"]["Row"][];
};

/** The parts of a task that can change after it is created. */
export type TaskPatch = Partial<Pick<Task, "title" | "details" | "status" | "assigneeId" | "dueDate">>;
export type StepPatch = Partial<Pick<TaskStep, "text" | "done" | "position">>;

const rowToTask = (row: TaskRow): Task => ({
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    details: row.details,
    status: row.status,
    assigneeId: row.assignee_id ?? undefined,
    dueDate: row.due_date ?? undefined,
    createdById: row.created_by_id ?? undefined,
    createdAt: new Date(row.created_at),
    steps: row.task_steps
        .map((step) => ({
            id: step.id,
            position: step.position,
            text: step.text,
            done: step.done,
            doneById: step.done_by_id ?? undefined,
            doneAt: step.done_at ? new Date(step.done_at) : undefined,
        }))
        .sort((a, b) => a.position - b.position),
    needs: row.task_needs.map((need) => ({
        id: need.id,
        linkId: need.link_id ?? undefined,
        entryId: need.entry_id ?? undefined,
        loginId: need.login_id ?? undefined,
    })),
});

const COLUMNS: Record<keyof TaskPatch, keyof Tables["tasks"]["Update"]> = {
    title: "title",
    details: "details",
    status: "status",
    assigneeId: "assignee_id",
    dueDate: "due_date",
};

/** Sends only the fields in the patch. A field set to undefined is cleared. */
export const taskPatchToRow = (patch: TaskPatch): Tables["tasks"]["Update"] =>
    Object.fromEntries(Object.entries(patch).map(([key, value]) => [COLUMNS[key as keyof TaskPatch], value ?? null]));

export async function getTasks(): Promise<Task[]> {
    const rows = await loadAll((from, to) => supabase
        .from("tasks")
        .select("*, task_steps(*), task_needs(*)")
        .order("created_at", { ascending: false }).order("id").range(from, to));
    return rows.map(rowToTask);
}

export async function createTask(task: Task): Promise<void> {
    await done(supabase.from("tasks").insert({
        id: task.id,
        project_id: task.projectId,
        title: task.title,
        details: task.details,
        due_date: task.dueDate ?? null,
    }));
    await addSteps(task, task.steps);
}

export const updateTask = (id: string, patch: TaskPatch): Promise<void> =>
    changed(supabase.from("tasks").update(taskPatchToRow(patch), { count: "exact" }).eq("id", id));

export const deleteTask = (id: string): Promise<void> =>
    done(supabase.from("tasks").delete().eq("id", id));

export async function addSteps(task: Pick<Task, "id" | "projectId">, steps: TaskStep[]): Promise<void> {
    if (steps.length === 0) return;
    await done(supabase.from("task_steps").insert(
        steps.map(({ id, position, text }) => ({ id, position, text, task_id: task.id, project_id: task.projectId }))
    ));
}

export const updateStep = (id: string, patch: StepPatch): Promise<void> =>
    changed(supabase.from("task_steps").update(patch, { count: "exact" }).eq("id", id));

export const deleteStep = (id: string): Promise<void> =>
    done(supabase.from("task_steps").delete().eq("id", id));

export const addNeed = (task: Task, need: TaskNeed): Promise<void> =>
    done(supabase.from("task_needs").insert({
        id: need.id,
        task_id: task.id,
        project_id: task.projectId,
        link_id: need.linkId ?? null,
        entry_id: need.entryId ?? null,
        login_id: need.loginId ?? null,
    }));

export const removeNeed = (id: string): Promise<void> =>
    done(supabase.from("task_needs").delete().eq("id", id));
