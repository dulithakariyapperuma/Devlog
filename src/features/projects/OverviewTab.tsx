import { Link } from "react-router-dom";
import { format } from "date-fns";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import LinkedText from "@/components/LinkedText";
import Panel from "@/components/Panel";
import PersonAvatar from "@/components/PersonAvatar";
import type { Project } from "@/data/mockData";
import LinkRow from "@/features/files/LinkRow";
import { pinnedFirst } from "@/features/files/linkKind";
import TaskRow from "@/features/tasks/TaskRow";
import { byDueDate } from "@/features/tasks/dueDate";
import type { Adding } from "./ProjectPage";
import RecentChanges from "./RecentChanges";
import StartHerePanel from "./StartHerePanel";
import { recentChanges } from "./activity";

const SHOWN = 5;
const linkStyle = "text-sm font-medium text-primary hover:underline underline-offset-2";

interface Props {
    project: Project;
    onAdd: (what: Adding) => void;
    /** Left out for people who can't change the project. */
    onEdit?: () => void;
}

/** What the project is, what is open, where the files are and who to ask. */
export default function OverviewTab({ project, onAdd, onEdit }: Props) {
    const { allMembers } = useAuth();
    const workspace = useWorkspace();
    const here = <T extends { projectId: string }>(list: T[]) => list.filter((x) => x.projectId === project.id);
    const tasks = here(workspace.tasks), links = here(workspace.links).sort(pinnedFirst), bugs = here(workspace.bugs);
    const guides = here(workspace.guides), logins = here(workspace.logins);

    const open = tasks.filter((t) => t.status !== "done").sort(byDueDate);
    const people = allMembers
        .filter((m) => project.memberIds.includes(m.id))
        .sort((a, b) => Number(project.leadIds.includes(b.id)) - Number(project.leadIds.includes(a.id)));

    return (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2 grid grid-cols-1 gap-5">
                <Panel title="About this project">
                    {project.description ? <LinkedText text={project.description} /> : <p className="text-sm text-muted-foreground">No description yet.</p>}
                    <p className="text-xs text-muted-foreground mt-3">
                        Started {format(project.startDate, "d MMMM yyyy")}{project.endDate && `, ends ${format(project.endDate, "d MMMM yyyy")}`}
                    </p>
                </Panel>

                <StartHerePanel project={project} />

                <Panel title="Open tasks" action={open.length > SHOWN && <Link to={`/projects/${project.id}/tasks`} className={linkStyle}>See all {open.length}</Link>}>
                    {open.length === 0
                        ? <p className="text-sm text-muted-foreground">Nothing to do right now. <button onClick={() => onAdd("task")} className={linkStyle}>Add a task</button></p>
                        : <ul className="divide-y divide-border/60">{open.slice(0, SHOWN).map((task) => <TaskRow key={task.id} task={task} />)}</ul>}
                </Panel>

                <Panel title="What changed">
                    <RecentChanges changes={recentChanges({ projects: [project], tasks, links, bugs, guides, logins }, 6)} />
                </Panel>
            </div>

            <div className="grid grid-cols-1 gap-5">
                <Panel title="Files and links" action={links.length > SHOWN && <Link to={`/projects/${project.id}/files`} className={linkStyle}>See all {links.length}</Link>}>
                    {links.length === 0
                        ? <p className="text-sm text-muted-foreground">No links yet. <button onClick={() => onAdd("link")} className={linkStyle}>Add the first one</button></p>
                        : <ul className="space-y-1">{links.slice(0, SHOWN).map((link) => <li key={link.id}><LinkRow link={link} /></li>)}</ul>}
                </Panel>

                <Panel title="People" action={onEdit && <button onClick={onEdit} className={linkStyle}>Change</button>}>
                    {people.length === 0 && <p className="text-sm text-muted-foreground">Nobody yet. Only office admins can open this project.</p>}
                    <ul className="space-y-3">
                        {people.map((m) => (
                            <li key={m.id} className="flex items-center gap-3 text-sm">
                                <PersonAvatar person={m} />
                                <span className="min-w-0">
                                    <span className="block font-medium text-foreground truncate">{m.name}</span>
                                    <span className="block text-xs text-muted-foreground truncate">{project.leadIds.includes(m.id) ? "Project lead" : m.role}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Panel>
            </div>
        </div>
    );
}
