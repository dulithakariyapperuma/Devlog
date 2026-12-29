import { useState } from "react";
import { ListChecks, Plus } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import FilterChips from "@/components/FilterChips";
import { Button } from "@/components/ui/button";
import type { Project, Task } from "@/data/mockData";
import { byDueDate } from "./dueDate";
import TaskRow from "./TaskRow";

export default function TasksTab({ project, onAdd }: { project: Project; onAdd: () => void }) {
    const { currentUser } = useAuth();
    const { tasks } = useWorkspace();
    const [filter, setFilter] = useState("open");

    const all = tasks.filter((t) => t.projectId === project.id);
    const filters: Record<string, (t: Task) => boolean> = {
        open: (t) => t.status !== "done",
        mine: (t) => t.status !== "done" && t.assigneeId === currentUser?.id,
        nobody: (t) => t.status !== "done" && !t.assigneeId,
        done: (t) => t.status === "done",
    };
    const shown = all.filter(filters[filter]).sort(byDueDate);
    const label = (name: string, id: string): [string, string] => [id, `${name} (${all.filter(filters[id]).length})`];

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> New task</Button>;

    if (all.length === 0) return (
        <EmptyState icon={ListChecks} title="No tasks yet" text="Write down a job and its steps, then give it to someone on the project.">
            {newButton}
        </EmptyState>
    );

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <FilterChips
                    value={filter}
                    onChange={setFilter}
                    options={[label("Open", "open"), label("Mine", "mine"), label("Nobody's yet", "nobody"), label("Done", "done")]}
                />
                {newButton}
            </div>
            <div className="glass-card rounded-2xl px-5 py-2">
                {shown.length === 0
                    ? <p className="py-10 text-center text-sm text-muted-foreground">No tasks here.</p>
                    : <ul className="divide-y divide-border/60">{shown.map((task) => <TaskRow key={task.id} task={task} />)}</ul>}
            </div>
        </>
    );
}
