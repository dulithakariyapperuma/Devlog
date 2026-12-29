import type { TaskStatus } from "@/data/mockData";

export const TASK_STATUS: Record<TaskStatus, { label: string; className: string }> = {
    "todo": { label: "To do", className: "bg-muted text-muted-foreground" },
    "in-progress": { label: "In progress", className: "status-in-progress" },
    "done": { label: "Done", className: "status-resolved" },
};
