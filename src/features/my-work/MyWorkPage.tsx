import { useState } from "react";
import { Link } from "react-router-dom";
import { Bug, FolderKanban, FolderPlus } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import FilterChips from "@/components/FilterChips";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import MyNotes from "@/features/notes/MyNotes";
import { recentChanges } from "@/features/projects/activity";
import RecentChanges from "@/features/projects/RecentChanges";
import TaskRow from "@/features/tasks/TaskRow";
import { byDueDate, isLate } from "@/features/tasks/dueDate";

/** The first screen: what this person has to do, and what changed around them. */
export default function MyWorkPage() {
    const { currentUser } = useAuth();
    const workspace = useWorkspace();
    const { projects, tasks, bugs } = workspace;
    const [view, setView] = useState("work");
    usePageTitle("My work");

    const nameOf = (projectId: string) => projects.find((p) => p.id === projectId)?.name;
    const myTasks = tasks.filter((t) => t.assigneeId === currentUser?.id && t.status !== "done").sort(byDueDate);
    const myBugs = bugs.filter((b) => b.assigneeId === currentUser?.id && (b.status === "open" || b.status === "in-review"));
    const myProjects = projects.filter((p) => p.status === "active" && p.memberIds.includes(currentUser?.id ?? ""));
    const lateCount = myTasks.filter((t) => isLate(t)).length;

    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">Hello, {currentUser?.name.split(" ")[0]}</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        {myTasks.length === 0 ? "You have no open tasks." : `You have ${myTasks.length} open ${myTasks.length === 1 ? "task" : "tasks"}.`}
                        {lateCount > 0 && <span className="text-destructive font-medium"> {lateCount} {lateCount === 1 ? "is" : "are"} late.</span>}
                    </p>
                </div>
                <FilterChips value={view} onChange={setView} options={[["work", "To do"], ["notes", "My notes"]]} />
            </div>

            {view === "notes" ? <MyNotes /> : projects.length === 0 ? (
                <EmptyState
                    icon={FolderKanban}
                    title={currentUser?.isAdmin ? "Start with your first project" : "You're not on a project yet"}
                    text={currentUser?.isAdmin
                        ? "A project keeps its tasks, files, notes, issues and chat in one place for the people on it."
                        : "Ask your office admin or project lead to add you. Your tasks will show up here."}
                >
                    <Button asChild className="gap-2"><Link to="/projects"><FolderPlus className="h-4 w-4" /> Go to Projects</Link></Button>
                </EmptyState>
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
                    <div className="lg:col-span-2 grid grid-cols-1 gap-5">
                        <Panel title="My tasks">
                            {myTasks.length === 0
                                ? <p className="text-sm text-muted-foreground">Nothing is waiting for you. Tasks given to you show up here.</p>
                                : <ul className="divide-y divide-border/60">{myTasks.map((t) => <TaskRow key={t.id} task={t} projectName={nameOf(t.projectId)} />)}</ul>}
                        </Panel>
                        {myBugs.length > 0 && (
                            <Panel title="Issues to fix">
                                <ul className="space-y-1">
                                    {myBugs.map((b) => (
                                        <li key={b.id}>
                                            <Link to={`/projects/${b.projectId}/issues?issue=${b.id}`} className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-primary/5">
                                                <Bug className="h-4 w-4 shrink-0 text-red-600" />
                                                <span className="min-w-0">
                                                    <span className="block text-sm font-medium text-foreground truncate">{b.title}</span>
                                                    <span className="block text-xs text-muted-foreground truncate">{nameOf(b.projectId)}</span>
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-5">
                        <Panel title="My projects" action={<Link to="/projects" className="text-sm font-medium text-primary hover:underline underline-offset-2">See all</Link>}>
                            {myProjects.length === 0 && <p className="text-sm text-muted-foreground">You're not on an active project.</p>}
                            <ul className="space-y-1">
                                {myProjects.map((p) => (
                                    <li key={p.id}>
                                        <Link to={`/projects/${p.id}`} className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg text-sm font-medium text-foreground hover:bg-primary/5">
                                            <FolderKanban className="h-4 w-4 shrink-0 text-primary" /> <span className="truncate">{p.name}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                        <Panel title="What changed"><RecentChanges changes={recentChanges(workspace, 8)} projects={projects} /></Panel>
                    </div>
                </div>
            )}
        </>
    );
}
