import type { Guide, Login, Project, ProjectLink, Task } from "@/data/mockData";

export interface Result {
    id: string;
    kind: "Task" | "Login" | "File" | "Guide" | "Note";
    title: string;
    text: string;
    projectId: string;
    to: string;
    /** Opens a page outside DevLog. */
    isExternal?: boolean;
}

interface Everything {
    projects: Project[];
    tasks: Task[];
    logins: Login[];
    links: ProjectLink[];
    guides: Guide[];
}

/**
 * Finds everything that contains every word, in any order. Logins are found by
 * their name and address. Their usernames and passwords aren't in the browser.
 */
export function searchAll(query: string, { projects, tasks, logins, links, guides }: Everything): Result[] {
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
        ...logins.filter((l) => words.every((w) => /^(logins?|passwords?)$/.test(w) || `${l.name} ${l.url}`.toLowerCase().includes(w))).map((l): Result => ({
            id: l.id, kind: "Login", title: l.name, text: l.url, projectId: l.projectId, to: `/projects/${l.projectId}/logins?login=${l.id}`,
        })),
        ...links.filter((l) => matches(l.title, l.url)).map((l): Result => ({
            id: l.id, kind: "File", title: l.title, text: l.url, projectId: l.projectId, to: l.url, isExternal: true,
        })),
        ...guides.filter((g) => matches(g.title, g.details, ...g.steps)).map((g): Result => ({
            id: g.id, kind: "Guide", title: g.title, text: g.steps.join(", "), projectId: g.projectId, to: `/projects/${g.projectId}/notes?guide=${g.id}`,
        })),
        ...projects.flatMap((p) => p.entries
            .filter((e) => matches(e.title, e.module, e.explanation, e.errorMessage, e.codeSnippet, e.author.name))
            .map((e): Result => ({
                id: e.id, kind: "Note", title: e.title, text: e.explanation, projectId: p.id, to: `/projects/${p.id}/notes?note=${e.id}`,
            }))),
    ];
}
