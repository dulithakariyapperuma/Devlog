import type { BugReport, Guide, Project, ProjectLink, Task } from "@/data/mockData";

export interface Change {
    id: string;
    at: Date;
    whoId?: string;
    what: string;
    title: string;
    projectId: string;
    /** The address that opens it. */
    to: string;
}

interface Workspace {
    projects: Project[];
    tasks: Task[];
    links: ProjectLink[];
    bugs: BugReport[];
    guides: Guide[];
}

/** What happened lately, newest first. */
export function recentChanges({ projects, tasks, links, bugs, guides }: Workspace, limit: number): Change[] {
    const notes = projects.flatMap((p) => p.entries.map((e): Change => ({
        id: e.id, at: e.timestamp, whoId: e.author.id, what: "wrote", title: e.title,
        projectId: p.id, to: `/projects/${p.id}/notes?note=${e.id}`,
    })));
    const taskChanges = tasks.flatMap((t): Change[] => [
        { id: t.id, at: t.createdAt, whoId: t.createdById, what: "added the task", title: t.title, projectId: t.projectId, to: `/tasks/${t.id}` },
        ...t.steps.filter((s) => s.doneAt).map((s): Change => ({
            id: s.id, at: s.doneAt!, whoId: s.doneById, what: "finished the step", title: s.text, projectId: t.projectId, to: `/tasks/${t.id}`,
        })),
    ]);
    const files = links.map((l): Change => ({
        id: l.id, at: l.createdAt, whoId: l.addedById, what: "added the link", title: l.title, projectId: l.projectId, to: `/projects/${l.projectId}/files`,
    }));
    const reports = bugs.map((b): Change => ({
        id: b.id, at: b.timestamp, whoId: b.reportedById, what: "reported the issue", title: b.title, projectId: b.projectId, to: `/projects/${b.projectId}/issues?issue=${b.id}`,
    }));
    const newGuides = guides.map((g): Change => ({
        id: g.id, at: g.createdAt, whoId: g.createdById, what: "wrote the guide", title: g.title, projectId: g.projectId, to: `/projects/${g.projectId}/notes?guide=${g.id}`,
    }));
    return [...notes, ...taskChanges, ...files, ...reports, ...newGuides]
        .sort((a, b) => b.at.getTime() - a.at.getTime())
        .slice(0, limit);
}
