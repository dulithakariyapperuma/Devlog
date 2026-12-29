import type { ProjectStatus } from "@/data/mockData";

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; className: string }> = {
    active: { label: "Active", className: "status-in-progress" },
    paused: { label: "Paused", className: "bg-muted text-muted-foreground" },
    completed: { label: "Finished", className: "status-resolved" },
};
