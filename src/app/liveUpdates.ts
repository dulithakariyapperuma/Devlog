import { onLive } from "@/lib/live";
import { supabase } from "@/lib/supabase";

/** The parts of the workspace, and which tables each one is read from. */
export type Part = "projects" | "tasks" | "links" | "bugs" | "guides" | "logins" | "teams" | "notifications";
export const ALL_PARTS: Part[] = ["projects", "tasks", "links", "bugs", "guides", "logins", "teams", "notifications"];

const TABLES: Record<string, Part[]> = {
    // Being added to a project, or taken off one, changes everything you can see.
    projects: ALL_PARTS,
    project_members: ALL_PARTS,
    solution_entries: ["projects"],
    tasks: ["tasks"],
    task_steps: ["tasks"],
    task_needs: ["tasks"],
    links: ["links"],
    bug_reports: ["bugs"],
    guides: ["guides"],
    // Deleting a login also takes it off the tasks that need it.
    logins: ["logins", "tasks"],
    login_access: ["logins"],
    teams: ["teams"],
    team_members: ["teams"],
    notifications: ["notifications"],
};

/**
 * Calls back when a colleague changes something. The database only reports rows
 * this person may see, except for deletions: those reach everybody, but carry
 * only the id. "isKnown" skips the ones that have nothing to do with us.
 * Returns a function that stops the updates.
 */
export function subscribeToWorkspace(
    isKnown: (id: string) => boolean,
    onChange: (parts: Part[]) => void
): () => void {
    const channel = supabase.channel("workspace");
    for (const [table, parts] of Object.entries(TABLES)) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
            const old = payload.old as { id?: string; project_id?: string; login_id?: string; team_id?: string };
            if (payload.eventType !== "DELETE" || isKnown(old.id ?? old.project_id ?? old.login_id ?? old.team_id ?? "")) onChange(parts);
        });
    }
    onLive(channel, () => onChange(ALL_PARTS)).subscribe();
    return () => { supabase.removeChannel(channel); };
}
