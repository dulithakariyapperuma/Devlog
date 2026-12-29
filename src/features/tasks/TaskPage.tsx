import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { ArrowLeft, BookOpen, CheckCircle2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import NotFoundPage from "@/app/NotFoundPage";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import LinkedText from "@/components/LinkedText";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TaskStatus } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import GuideFormModal from "@/features/guides/GuideFormModal";
import { usePageTitle } from "@/hooks/use-page-title";
import AssignPanel from "./AssignPanel";
import StepList from "./StepList";
import TaskFormModal from "./TaskFormModal";
import TaskNeeds from "./TaskNeeds";
import { TASK_STATUS } from "./taskStatus";

/** One task. Emails link straight here. */
export default function TaskPage() {
    const { taskId } = useParams();
    const navigate = useNavigate();
    const { everyone } = useAuth();
    const { projects, tasks, guides, editTask, deleteTask, addGuide } = useWorkspace();
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [savingGuide, setSavingGuide] = useState(false);

    const task = tasks.find((t) => t.id === taskId);
    const project = projects.find((p) => p.id === task?.projectId);
    usePageTitle(task?.title ?? "Task");
    if (!task || !project) return (
        <NotFoundPage title="You can't open this task" text="You may not be on its project, or it was deleted. Ask the person who sent you the link." />
    );

    const doneSteps = task.steps.filter((s) => s.done).length;
    const allStepsDone = task.steps.length > 0 && doneSteps === task.steps.length;
    const hasGuide = guides.some((g) => g.projectId === project.id && g.title === task.title);
    const creator = everyone.find((m) => m.id === task.createdById);

    return (
        <>
            <Link to={`/projects/${project.id}/tasks`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3">
                <ArrowLeft className="h-4 w-4" /> {project.name}, Tasks
            </Link>

            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-foreground break-words">{task.title}</h1>
                    <p className="text-sm text-muted-foreground mt-1">Added {creator && `by ${creator.name} `}on {format(task.createdAt, "d MMMM yyyy")}</p>
                </div>
                <div className="flex items-center gap-2">
                    <Select value={task.status} onValueChange={(v) => editTask(task.id, { status: v as TaskStatus })}>
                        <SelectTrigger aria-label="Status" className={`w-36 rounded-full border-0 font-semibold ${TASK_STATUS[task.status].className}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {Object.entries(TASK_STATUS).map(([id, s]) => <SelectItem key={id} value={id}>{s.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" aria-label="Task options"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4 mr-2" /> Edit name and details</DropdownMenuItem>
                            {task.steps.length > 0 && <DropdownMenuItem onSelect={() => setSavingGuide(true)}><BookOpen className="h-4 w-4 mr-2" /> Save the steps as a guide</DropdownMenuItem>}
                            <DropdownMenuItem onSelect={() => setDeleting(true)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete task</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
                <div className="lg:col-span-2 grid grid-cols-1 gap-5">
                    {task.details && (
                        <Panel title="Details"><LinkedText text={task.details} /></Panel>
                    )}
                    <Panel title="Steps" action={task.steps.length > 0 && <span className="text-sm text-muted-foreground">{doneSteps} of {task.steps.length} done</span>}>
                        <StepList task={task} />
                        {allStepsDone && task.status !== "done" && (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl status-resolved px-4 py-3">
                                <p className="text-sm font-medium">Every step is done.</p>
                                <Button size="sm" className="gap-2" onClick={() => editTask(task.id, { status: "done" })}>
                                    <CheckCircle2 className="h-4 w-4" /> Finish the task
                                </Button>
                            </div>
                        )}
                        {task.status === "done" && task.steps.length > 1 && !hasGuide && (
                            <p className="mt-4 text-sm text-muted-foreground">
                                Will someone do this again? <button onClick={() => setSavingGuide(true)} className="font-medium text-primary hover:underline underline-offset-2">Save the steps as a guide</button>
                            </p>
                        )}
                    </Panel>
                    <Panel title="What this task needs"><TaskNeeds task={task} project={project} /></Panel>
                </div>
                <AssignPanel task={task} project={project} />
            </div>

            <TaskFormModal
                task={task} projectId={project.id} open={editing} onOpenChange={setEditing}
                onSubmit={({ title, details }) => editTask(task.id, { title, details })}
            />
            {savingGuide && (
                <GuideFormModal
                    projectId={project.id} start={{ title: task.title, details: task.details, steps: task.steps.map((s) => s.text) }}
                    onSubmit={addGuide} onClose={() => setSavingGuide(false)}
                />
            )}
            <ConfirmDelete
                open={deleting} onOpenChange={setDeleting}
                title="Delete this task?" text="Its steps are deleted too. The files, notes and logins it points to stay on the project."
                onConfirm={() => { deleteTask(task.id); navigate(`/projects/${project.id}/tasks`); }}
            />
        </>
    );
}
