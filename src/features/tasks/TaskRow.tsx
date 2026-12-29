import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import PersonAvatar from "@/components/PersonAvatar";
import type { Task } from "@/data/mockData";
import { dueLabel, isLate } from "./dueDate";
import { TASK_STATUS } from "./taskStatus";

/** One task in a list. In My work, pass the project's name: it is shown instead of the person. */
export default function TaskRow({ task, projectName }: { task: Task; projectName?: string }) {
    const { everyone } = useAuth();
    const person = everyone.find((m) => m.id === task.assigneeId);
    const done = task.steps.filter((s) => s.done).length;
    const status = TASK_STATUS[task.status];
    const late = isLate(task);

    const info = [
        projectName ?? person?.name ?? "Nobody yet",
        task.steps.length > 0 && `${done} of ${task.steps.length} steps done`,
    ].filter(Boolean).join(" · ");

    return (
        <li>
            <Link
                to={`/tasks/${task.id}`}
                className="flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
                {person ? <PersonAvatar person={person} /> : <span className="h-7 w-7 shrink-0 rounded-full border-2 border-dashed border-muted-foreground/40" />}
                <span className="flex-1 min-w-0">
                    <span className={`block text-sm font-medium truncate ${task.status === "done" ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</span>
                    <span className="block text-xs text-muted-foreground truncate">{info}</span>
                </span>
                {task.dueDate && task.status !== "done" && (
                    <span className={`text-xs font-medium shrink-0 ${late ? "text-destructive" : "text-muted-foreground"}`}>
                        {late ? `Late, ${dueLabel(task.dueDate)}` : dueLabel(task.dueDate)}
                    </span>
                )}
                <span className={`hidden sm:inline px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${status.className}`}>{status.label}</span>
            </Link>
        </li>
    );
}
