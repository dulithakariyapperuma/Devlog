import type { Project, ProjectLink, Task } from "@/data/mockData";

export interface Result {
    id: string;
    kind: "Task" | "File" | "Note";
    title: string;
    text: string;
    projectId: string;
    to: string;
    /** Opens a page outside DevLog. */
    isExternal?: boolean;
}

/** Finds tasks, files and notes that contain every word, in any order. */
export function searchAll(query: string, { projects, tasks, links }: { projects: Project[]; tasks: Task[]; links: ProjectLink[] }): Result[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const matches = (...texts: (string | undefined)[]) => {
        const all = texts.join(" ").toLowerCase();
        return words.every((word) => all.includes(word));
    };

    return [
        ...tasks.filter((t) => matches(t.title, t.details, ...t.steps.map((s) => s.text))).map((t): Result => ({
            id: t.id, kind: "Task", title: t.title, text: t.details || t.steps.map((s) => s.text).join(", "), projectId: t.projectId, to: `/tasks/${t.id}`,
        })),
        ...links.filter((l) => matches(l.title, l.url)).map((l): Result => ({
            id: l.id, kind: "File", title: l.title, text: l.url, projectId: l.projectId, to: l.url, isExternal: true,
        })),
        ...projects.flatMap((p) => p.entries
            .filter((e) => matches(e.title, e.module, e.explanation, e.errorMessage, e.codeSnippet, e.author.name))
            .map((e): Result => ({
                id: e.id, kind: "Note", title: e.title, text: e.explanation, projectId: p.id, to: `/projects/${p.id}/notes?note=${e.id}`,
            }))),
    ];
}
