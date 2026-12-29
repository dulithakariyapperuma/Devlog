import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Bug, KeyRound, Link2, ListChecks, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import type { Guide } from "@/data/mockData";
import { usePageTitle } from "@/hooks/use-page-title";
import ConfirmDelete from "@/components/ConfirmDelete";
import NotFoundPage from "@/app/NotFoundPage";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import BugFormModal from "@/features/bugs/BugFormModal";
import BugsTab from "@/features/bugs/BugsTab";
import ChatTab from "@/features/chat/ChatTab";
import FilesTab from "@/features/files/FilesTab";
import LinkFormModal from "@/features/files/LinkFormModal";
import GuideFormModal from "@/features/guides/GuideFormModal";
import LoginFormModal from "@/features/logins/LoginFormModal";
import LoginsTab from "@/features/logins/LoginsTab";
import NotesTab from "@/features/notes/NotesTab";
import EntryFormModal from "@/features/notes/EntryFormModal";
import TaskFormModal from "@/features/tasks/TaskFormModal";
import TasksTab from "@/features/tasks/TasksTab";
import OverviewTab from "./OverviewTab";
import ProjectFormModal from "./ProjectFormModal";
import { PROJECT_STATUS } from "./projectStatus";

/** What the Add button can make. */
export type Adding = "task" | "login" | "link" | "note" | "guide" | "bug";

const TABS = ["overview", "tasks", "logins", "files", "notes", "bugs", "chat"] as const;
type Tab = (typeof TABS)[number];

const LABELS: Record<Tab, string> = {
    overview: "Overview", tasks: "Tasks", logins: "Logins", files: "Files", notes: "Notes", bugs: "Bugs", chat: "Chat",
};

export default function ProjectPage() {
    const { projectId, tab = "overview" } = useParams();
    const navigate = useNavigate();
    const { currentUser, hasTwoStep } = useAuth();
    const { projects, tasks, links, bugs, logins, canManage, saveProject, deleteProject, addTask, addLink, addNote, addGuide, addBug } = useWorkspace();
    const [adding, setAdding] = useState<Adding | null>(null);
    const [fromGuide, setFromGuide] = useState<Guide>();
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    // On a phone the row of tabs is wider than the screen.
    const currentTab = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
        const link = currentTab.current, row = link?.parentElement;
        // Not scrollIntoView: the Tab key would then start here instead of at the top.
        if (row) row.scrollLeft += link.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - link.offsetWidth) / 2;
    }, [tab, projectId]);

    const project = projects.find((p) => p.id === projectId);
    usePageTitle(project ? (tab === "overview" ? project.name : `${LABELS[tab as Tab]}, ${project.name}`) : "Projects");
    if (!project) return (
        <NotFoundPage title="You can't open this project" text="You may not be on it, or it was deleted. Ask the project lead or your office admin to add you." />
    );
    if (!TABS.includes(tab as Tab)) return <Navigate to={`/projects/${project.id}`} replace />;

    const status = PROJECT_STATUS[project.status];
    const counts: Partial<Record<Tab, number>> = {
        tasks: tasks.filter((t) => t.projectId === project.id && t.status !== "done").length,
        logins: logins.filter((l) => l.projectId === project.id).length,
        files: links.filter((l) => l.projectId === project.id).length,
        notes: project.entries.length,
        bugs: bugs.filter((b) => b.projectId === project.id && b.status === "open").length,
    };
    const closeForm = (open: boolean) => { if (!open) { setAdding(null); setFromGuide(undefined); } };
    // Logins need two-step sign-in. Their tab explains it and turns it on.
    const add = (what: Adding) => (what === "login" && !hasTwoStep ? navigate(`/projects/${project.id}/logins`) : setAdding(what));

    return (
        <>
            <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3">
                <ArrowLeft className="h-4 w-4" /> Projects
            </Link>

            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div className="min-w-0">
                    {project.client && <p className="text-sm text-muted-foreground">Client: {project.client}</p>}
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl font-bold text-foreground break-words min-w-0">{project.name}</h1>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${status.className}`}>{status.label}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {canManage(project) && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" aria-label="Project options"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4 mr-2" /> Edit project and people</DropdownMenuItem>
                                {currentUser?.isAdmin && (
                                    <DropdownMenuItem onSelect={() => setDeleting(true)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete project</DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button className="gap-2"><Plus className="h-4 w-4" /> Add</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setAdding("task")}><ListChecks className="h-4 w-4 mr-2" /> Task</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => add("login")}><KeyRound className="h-4 w-4 mr-2" /> Login</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAdding("link")}><Link2 className="h-4 w-4 mr-2" /> File or link</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAdding("note")}><NotebookPen className="h-4 w-4 mr-2" /> Note</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAdding("guide")}><BookOpen className="h-4 w-4 mr-2" /> Guide</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAdding("bug")}><Bug className="h-4 w-4 mr-2" /> Bug</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <nav aria-label="Parts of this project" className="flex gap-2 overflow-x-auto pb-2 mb-5 -mx-4 px-4 md:mx-0 md:px-0">
                {TABS.map((id) => (
                    <Link
                        key={id}
                        ref={tab === id ? currentTab : undefined}
                        to={`/projects/${project.id}${id === "overview" ? "" : `/${id}`}`}
                        aria-current={tab === id ? "page" : undefined}
                        className={`shrink-0 px-4 py-2 rounded-full border text-sm font-medium transition-colors ${tab === id
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card/60 text-muted-foreground hover:text-foreground"}`}
                    >
                        {LABELS[id]}
                        {counts[id] ? <span className="ml-1.5 text-xs opacity-70">{counts[id]}</span> : null}
                    </Link>
                ))}
            </nav>

            {tab === "overview" && <OverviewTab project={project} onAdd={add} onEdit={canManage(project) ? () => setEditing(true) : undefined} />}
            {tab === "tasks" && <TasksTab project={project} onAdd={() => setAdding("task")} />}
            {tab === "logins" && <LoginsTab project={project} onAdd={() => setAdding("login")} />}
            {tab === "files" && <FilesTab project={project} onAdd={() => setAdding("link")} />}
            {tab === "notes" && <NotesTab project={project} onAdd={() => setAdding("note")} onAddGuide={() => setAdding("guide")} onUseGuide={(guide) => { setFromGuide(guide); setAdding("task"); }} />}
            {tab === "bugs" && <BugsTab project={project} onAdd={() => setAdding("bug")} />}
            {tab === "chat" && <ChatTab project={project} />}

            <TaskFormModal
                open={adding === "task"}
                onOpenChange={closeForm}
                projectId={project.id}
                guide={fromGuide}
                onSubmit={(task) => {
                    // The task's own page is where it is given to someone.
                    addTask(task);
                    navigate(`/tasks/${task.id}`);
                }}
            />
            <LinkFormModal open={adding === "link"} onOpenChange={closeForm} projectId={project.id} onSubmit={addLink} />
            <EntryFormModal open={adding === "note"} onOpenChange={closeForm} onSubmit={(note) => addNote(project.id, note)} />
            {adding === "login" && (
                <LoginFormModal project={project} onClose={() => setAdding(null)} onSaved={(login) => navigate(`/projects/${project.id}/logins?login=${login.id}`)} />
            )}
            {adding === "guide" && <GuideFormModal projectId={project.id} onSubmit={addGuide} onClose={() => setAdding(null)} />}
            {adding === "bug" && <BugFormModal project={project} onSubmit={addBug} onClose={() => setAdding(null)} />}
            <ProjectFormModal project={project} open={editing} onOpenChange={setEditing} onSubmit={saveProject} />
            <ConfirmDelete
                open={deleting}
                onOpenChange={setDeleting}
                title={`Delete ${project.name}?`}
                text="Its tasks, logins, links, notes, bugs and chat are deleted too. This can't be undone. To keep them, set the project to Finished instead."
                onConfirm={() => { deleteProject(project.id); navigate("/projects"); }}
            />
        </>
    );
}
