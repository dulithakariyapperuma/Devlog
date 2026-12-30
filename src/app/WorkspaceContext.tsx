import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
    initialBugReports, initialGuides, initialLinks, initialNotifications, initialProjects, initialTasks, initialTeams,
    type BugReport, type Guide, type Notification, type Project, type ProjectLink,
    type SolutionEntry, type Task, type TaskNeed, type TaskStep, type Team,
} from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { useCatchUp } from "@/hooks/use-catch-up";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import * as projectApi from "@/features/projects/projectService";
import * as taskApi from "@/features/tasks/taskService";
import { newSteps } from "@/features/tasks/steps";
import * as linkApi from "@/features/files/linkService";
import * as bugApi from "@/features/bugs/bugService";
import * as guideApi from "@/features/guides/guideService";
import * as teamApi from "@/features/teams/teamService";
import * as notificationApi from "@/features/notifications/notificationService";
import { ALL_PARTS, subscribeToWorkspace, type Part } from "./liveUpdates";

interface WorkspaceData {
    projects: Project[];
    tasks: Task[];
    links: ProjectLink[];
    bugs: BugReport[];
    guides: Guide[];
    teams: Team[];
    notifications: Notification[];
}

const EMPTY: WorkspaceData = { projects: [], tasks: [], links: [], bugs: [], guides: [], teams: [], notifications: [] };
const DEMO: WorkspaceData = {
    projects: initialProjects, tasks: initialTasks, links: initialLinks, bugs: initialBugReports,
    guides: initialGuides, teams: initialTeams, notifications: initialNotifications,
};

const LOAD: { [P in Part]: () => Promise<WorkspaceData[P]> } = {
    projects: projectApi.getProjects,
    tasks: taskApi.getTasks,
    links: linkApi.getLinks,
    bugs: bugApi.getBugReports,
    guides: guideApi.getGuides,
    teams: teamApi.getTeams,
    notifications: notificationApi.getNotifications,
};

/** Puts an item at the front of a list, or in place of the one with its id. */
const put = <T extends { id: string }>(list: T[], item: T): T[] =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];
const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id);
const editOne = <T extends { id: string }>(list: T[], id: string, edit: (item: T) => T): T[] =>
    list.map((x) => (x.id === id ? edit(x) : x));

/** Every action shows its result at once, saves it, and answers whether that worked. */
type Saved = Promise<boolean>;

function useWorkspaceData() {
    const { currentUser, everyone, refreshAccount } = useAuth();
    const myId = currentUser?.id ?? "";
    // The demo's notifications belong to its first person.
    const [data, setData] = useState<WorkspaceData>(
        isSupabaseConfigured ? EMPTY : { ...DEMO, notifications: myId === "1" ? DEMO.notifications : [] }
    );
    const [loading, setLoading] = useState(isSupabaseConfigured);
    const [loadError, setLoadError] = useState<string | null>(null);

    /** What the database has, as far as we know: "data" without the changes still on their way. */
    const savedData = useRef(data);
    const dataRef = useRef(data);
    dataRef.current = data;
    const everyoneRef = useRef(everyone);
    everyoneRef.current = everyone;

    /** Shows something that is already in the database. */
    const update = useCallback((edit: (data: WorkspaceData) => WorkspaceData) => {
        savedData.current = edit(savedData.current);
        setData(edit);
    }, []);

    // ── Loading ──────────────────────────────────────────────────────────────
    const saving = useRef(0); // changes still on their way to the database
    const edits = useRef(0); // how many changes were made so far
    const toLoad = useRef(new Set<Part>());
    const newestLoad = useRef<Partial<Record<Part, symbol>>>({});

    /** Loads parts again. Never puts older data on top of a change just made here. */
    const refresh = useCallback(async (parts: Part[] = ALL_PARTS): Promise<void> => {
        parts.forEach((part) => toLoad.current.add(part));
        if (!isSupabaseConfigured || saving.current > 0) return; // the last save calls this again

        const wanted = [...toLoad.current];
        toLoad.current.clear();
        const editsBefore = edits.current;
        const thisLoad = Symbol();
        wanted.forEach((part) => { newestLoad.current[part] = thisLoad; });
        const loaded = await Promise.all(wanted.map(async (part) => [part, await LOAD[part]()] as const));
        if (edits.current !== editsBefore) return refresh(wanted);
        // A slow answer must not replace one that was asked for later.
        const fresh: Partial<WorkspaceData> = Object.fromEntries(
            loaded.filter(([part]) => newestLoad.current[part] === thisLoad)
        );
        const hadProjects = dataRef.current.projects.length > 0;
        update((prev) => ({ ...prev, ...fresh }));

        // Someone may have joined the office after this page was opened. And when
        // every project is gone, this person may have left the office, or has to
        // enter a code since they turned on two-step sign-in somewhere else.
        const known = new Set(everyoneRef.current.map((m) => m.id));
        const strangers = fresh.projects?.some((p) => p.memberIds.some((id) => !known.has(id)));
        if (strangers || (hadProjects && fresh.projects?.length === 0)) await refreshAccount();
    }, [refreshAccount, update]);

    useEffect(() => {
        if (!isSupabaseConfigured) return;
        refresh().catch((e) => setLoadError(messageOf(e))).finally(() => setLoading(false));

        const quietly = (parts?: Part[]) => { refresh(parts).catch(() => { /* the next change tries again */ }); };

        // One action often changes several rows, so wait a moment and load once.
        const changed = new Set<Part>();
        let timer: ReturnType<typeof setTimeout>;
        const isKnown = (id: string) => {
            const { projects, tasks, links, bugs, guides, teams, notifications } = dataRef.current;
            return [...projects, ...tasks, ...links, ...bugs, ...guides, ...teams, ...notifications].some((x) => x.id === id)
                || projects.some((p) => p.entries.some((e) => e.id === id))
                || tasks.some((t) => t.steps.some((s) => s.id === id) || t.needs.some((n) => n.id === id));
        };
        const stop = subscribeToWorkspace(isKnown, (parts) => {
            parts.forEach((part) => changed.add(part));
            clearTimeout(timer);
            timer = setTimeout(() => { quietly([...changed]); changed.clear(); }, 400);
        });

        return () => { stop(); clearTimeout(timer); };
    }, [refresh]);

    useCatchUp(() => {
        refresh().catch(() => { /* the next change tries again */ });
        refreshAccount().catch(() => { /* the next change tries again */ });
    });

    // ── Saving ───────────────────────────────────────────────────────────────
    const queue = useRef<Promise<unknown>>(Promise.resolve());

    /**
     * Shows the change straight away, then saves it. Saves run one after another,
     * so a step can be ticked before its new task has reached the database.
     * If saving fails, say so and go back to what the database has.
     */
    const change = async (what: string, edit: (data: WorkspaceData) => WorkspaceData, action: () => Promise<void>): Saved => {
        setData(edit);
        if (!isSupabaseConfigured) return true;
        edits.current++;
        saving.current++;
        let worked = true;
        try {
            const run = queue.current.then(action);
            queue.current = run.catch(() => { /* reported below */ });
            await run;
            savedData.current = edit(savedData.current);
        } catch (e) {
            worked = false;
            toast.error(`Couldn't ${what}. ${messageOf(e)}`);
        }
        saving.current--;
        // Without a connection it can't be loaded again either, so show what was saved last.
        if (!worked || toLoad.current.size > 0) refresh(worked ? [] : ALL_PARTS).catch(() => setData(savedData.current));
        return worked;
    };

    // ── Projects ─────────────────────────────────────────────────────────────
    const saveProject = (project: Project): Saved =>
        change("save the project", (d) => ({ ...d, projects: put(d.projects, project) }), () => projectApi.saveProject(project));

    const deleteProject = (id: string): Saved =>
        change("delete the project", (d) => ({
            ...d,
            projects: without(d.projects, id),
            tasks: d.tasks.filter((t) => t.projectId !== id),
            links: d.links.filter((l) => l.projectId !== id),
            bugs: d.bugs.filter((b) => b.projectId !== id),
            guides: d.guides.filter((g) => g.projectId !== id),
            notifications: d.notifications.filter((n) => n.projectId !== id),
        }), () => projectApi.deleteProject(id));

    const saveStartHere = (id: string, words: string): Saved =>
        change("save the text", (d) => ({ ...d, projects: editOne(d.projects, id, (p) => ({ ...p, startHere: words })) }),
            () => projectApi.saveStartHere(id, words));

    const saveChatLink = (id: string, link: string): Saved =>
        change("save the chat link", (d) => ({ ...d, projects: editOne(d.projects, id, (p) => ({ ...p, chatLink: link })) }),
            () => projectApi.saveChatLink(id, link));

    // ── Notes ────────────────────────────────────────────────────────────────
    const editNotes = (projectId: string, edit: (notes: SolutionEntry[]) => SolutionEntry[]) => (d: WorkspaceData) =>
        ({ ...d, projects: editOne(d.projects, projectId, (p) => ({ ...p, entries: edit(p.entries) })) });

    const addNote = (projectId: string, note: SolutionEntry): Saved =>
        change("add the note", editNotes(projectId, (notes) => put(notes, note)), () => projectApi.createEntry(projectId, note));

    const editNote = (projectId: string, note: SolutionEntry): Saved =>
        change("save the note", editNotes(projectId, (notes) => put(notes, note)), () => projectApi.updateEntry(note));

    const deleteNote = (projectId: string, id: string): Saved =>
        change("delete the note", (d) => ({
            ...editNotes(projectId, (notes) => without(notes, id))(d),
            tasks: d.tasks.map((t) => ({ ...t, needs: t.needs.filter((n) => n.entryId !== id) })),
        }), () => projectApi.deleteEntry(id));

    // ── Tasks ────────────────────────────────────────────────────────────────
    const editInTask = (taskId: string, edit: (task: Task) => Partial<Task>) => (d: WorkspaceData) =>
        ({ ...d, tasks: editOne(d.tasks, taskId, (t) => ({ ...t, ...edit(t) })) });

    const addTask = (task: Task): Saved =>
        change("create the task", (d) => ({ ...d, tasks: put(d.tasks, task) }), () => taskApi.createTask(task));

    const editTask = (id: string, patch: taskApi.TaskPatch): Saved =>
        change("save the task", editInTask(id, () => patch), () => taskApi.updateTask(id, patch));

    const deleteTask = (id: string): Saved =>
        change("delete the task", (d) => ({ ...d, tasks: without(d.tasks, id) }), () => taskApi.deleteTask(id));

    const addSteps = (task: Task, texts: string[]): Saved => {
        const last = task.steps[task.steps.length - 1]?.position ?? 0;
        const steps = newSteps(texts, last);
        return change("add the step", editInTask(task.id, (t) => ({ steps: [...t.steps, ...steps] })), () => taskApi.addSteps(task, steps));
    };

    const renameStep = (task: Task, step: TaskStep, text: string): Saved =>
        change("save the step",
            editInTask(task.id, (t) => ({ steps: editOne(t.steps, step.id, (s) => ({ ...s, text })) })),
            () => taskApi.updateStep(step.id, { text }));

    /** Ticking the first step also moves the task from "To do" to "In progress". */
    const tickStep = (task: Task, step: TaskStep, done: boolean): Saved => {
        const starts = done && task.status === "todo";
        return change("save the step",
            editInTask(task.id, (t) => ({
                status: starts ? "in-progress" : t.status,
                steps: editOne(t.steps, step.id, (s) => ({
                    ...s, done, doneById: done ? myId : undefined, doneAt: done ? new Date() : undefined,
                })),
            })),
            async () => {
                await taskApi.updateStep(step.id, { done });
                if (starts) await taskApi.updateTask(task.id, { status: "in-progress" });
            });
    };

    /** Swaps a step with the one above (-1) or below (1). */
    const moveStep = (task: Task, step: TaskStep, by: -1 | 1): Saved | undefined => {
        const other = task.steps[task.steps.indexOf(step) + by];
        if (!other) return;
        return change("move the step",
            editInTask(task.id, (t) => ({
                steps: t.steps
                    .map((s) => (s.id === step.id ? { ...s, position: other.position } : s.id === other.id ? { ...s, position: step.position } : s))
                    .sort((a, b) => a.position - b.position),
            })),
            async () => {
                await taskApi.updateStep(step.id, { position: other.position });
                await taskApi.updateStep(other.id, { position: step.position });
            });
    };

    const deleteStep = (task: Task, id: string): Saved =>
        change("delete the step", editInTask(task.id, (t) => ({ steps: without(t.steps, id) })), () => taskApi.deleteStep(id));

    const addNeed = (task: Task, target: Omit<TaskNeed, "id">): Saved => {
        const need = { id: crypto.randomUUID(), ...target };
        return change("add it to the task", editInTask(task.id, (t) => ({ needs: [...t.needs, need] })), () => taskApi.addNeed(task, need));
    };

    const removeNeed = (task: Task, id: string): Saved =>
        change("take it off the task", editInTask(task.id, (t) => ({ needs: without(t.needs, id) })), () => taskApi.removeNeed(id));

    // ── Links ────────────────────────────────────────────────────────────────
    const addLink = (link: ProjectLink): Saved =>
        change("add the link", (d) => ({ ...d, links: put(d.links, link) }), () => linkApi.createLink(link));

    const editLink = (link: ProjectLink): Saved =>
        change("save the link", (d) => ({ ...d, links: put(d.links, link) }), () => linkApi.updateLink(link));

    const deleteLink = (id: string): Saved =>
        change("delete the link", (d) => ({
            ...d,
            links: without(d.links, id),
            tasks: d.tasks.map((t) => ({ ...t, needs: t.needs.filter((n) => n.linkId !== id) })),
        }), () => linkApi.deleteLink(id));

    // ── Guides ───────────────────────────────────────────────────────────────
    const addGuide = (guide: Guide): Saved =>
        change("save the guide", (d) => ({ ...d, guides: put(d.guides, guide) }), () => guideApi.createGuide(guide));

    const editGuide = (guide: Guide): Saved =>
        change("save the guide", (d) => ({ ...d, guides: put(d.guides, guide) }), () => guideApi.updateGuide(guide));

    const deleteGuide = (id: string): Saved =>
        change("delete the guide", (d) => ({ ...d, guides: without(d.guides, id) }), () => guideApi.deleteGuide(id));


    // ── Teams ────────────────────────────────────────────────────────────────
    const saveTeam = (team: Team): Saved =>
        change("save the team", (d) => ({ ...d, teams: put(d.teams, team).sort((a, b) => a.name.localeCompare(b.name)) }), () => teamApi.saveTeam(team));

    const deleteTeam = (id: string): Saved =>
        change("delete the team", (d) => ({ ...d, teams: without(d.teams, id) }), () => teamApi.deleteTeam(id));

    // ── Notifications ────────────────────────────────────────────────────────
    const markRead = (ids: string[]): Saved | undefined => {
        const unread = data.notifications.filter((n) => !n.read && ids.includes(n.id)).map((n) => n.id);
        if (unread.length === 0) return;
        return change("mark it as read",
            (d) => ({ ...d, notifications: d.notifications.map((n) => (unread.includes(n.id) ? { ...n, read: true } : n)) }),
            () => notificationApi.markRead(unread));
    };

    /** Before a decision that depends on it: make sure the screen shows the newest work. */
    const loadAgain = useCallback(() => { refresh().catch(() => { /* what we have still shows */ }); }, [refresh]);

    // ── People ───────────────────────────────────────────────────────────────
    /** Call after someone was removed: their open work now belongs to someone else. */
    const personLeft = async (personId: string, handOverTo?: string): Promise<void> => {
        if (isSupabaseConfigured) return refresh();
        const today = format(new Date(), "yyyy-MM-dd");
        const name = everyone.find((m) => m.id === personId)?.name;
        update((d) => ({
            ...d,
            projects: d.projects.map((p) => ({
                ...p,
                memberIds: p.memberIds.filter((id) => id !== personId),
                leadIds: p.leadIds.filter((id) => id !== personId),
            })),
            tasks: d.tasks.map((t) => (t.assigneeId === personId && t.status !== "done" ? { ...t, assigneeId: handOverTo } : t)),
            bugs: d.bugs.map((b) => (b.assigneeId === personId ? { ...b, assigneeId: handOverTo } : b)),
            teams: d.teams.map((t) => ({ ...t, personIds: t.personIds.filter((id) => id !== personId) })),
        }));
    };

    // ── Bugs ─────────────────────────────────────────────────────────────────
    const addBug = (bug: BugReport): Saved =>
        change("report the bug", (d) => ({ ...d, bugs: put(d.bugs, bug) }), () => bugApi.createBugReport(bug));

    const editBug = (id: string, patch: bugApi.BugPatch): Saved =>
        change("save the bug",
            (d) => ({ ...d, bugs: editOne(d.bugs, id, (b) => ({ ...b, ...patch, updatedAt: new Date() })) }),
            () => bugApi.updateBugReport(id, patch));

    const deleteBug = (id: string): Saved =>
        change("delete the bug", (d) => ({ ...d, bugs: without(d.bugs, id) }), () => bugApi.deleteBugReport(id));

    // ── What this person sees ────────────────────────────────────────────────
    const visible = useMemo<WorkspaceData>(() => {
        // The database only sends projects this person may open. The demo has no
        // database, so it applies the same rule here.
        const open = isSupabaseConfigured || currentUser?.isAdmin
            ? data.projects
            : data.projects.filter((p) => p.memberIds.includes(myId));
        const openIds = new Set(open.map((p) => p.id));
        const inOpen = <T extends { projectId: string }>(list: T[]) => list.filter((x) => openIds.has(x.projectId));

        // Show each author's current name, including people who have left.
        const people = new Map(everyone.map((m) => [m.id, m]));
        const projects = open.map((p) => ({
            ...p,
            entries: p.entries.map((e) => ({ ...e, author: people.get(e.author.id) ?? e.author })),
        }));
        return {
            projects, teams: data.teams, notifications: data.notifications,
            tasks: inOpen(data.tasks), links: inOpen(data.links), bugs: inOpen(data.bugs),
            guides: inOpen(data.guides),
        };
    }, [data, everyone, currentUser?.isAdmin, myId]);

    /** Admins and the project's leads can change a project and its people. */
    const canManage = (project: Project) => currentUser?.isAdmin === true || project.leadIds.includes(myId);

    return {
        ...visible, loading, loadError, refresh, canManage,
        saveProject, deleteProject, saveStartHere, saveChatLink,
        addNote, editNote, deleteNote,
        addTask, editTask, deleteTask, addSteps, renameStep, tickStep, moveStep, deleteStep, addNeed, removeNeed,
        addLink, editLink, deleteLink,
        addBug, editBug, deleteBug,
        addGuide, editGuide, deleteGuide,
        saveTeam, deleteTeam, markRead, loadAgain, personLeft,
    };
}

type Workspace = ReturnType<typeof useWorkspaceData>;
const WorkspaceContext = createContext<Workspace | null>(null);

/** Projects, tasks, links and bugs, shared by every screen. */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
    return <WorkspaceContext.Provider value={useWorkspaceData()}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
    const ctx = useContext(WorkspaceContext);
    if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
    return ctx;
}
