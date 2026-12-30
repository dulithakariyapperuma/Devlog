import type { Notification, NotificationKind } from "@/data/mockData";

interface Meaning {
    /** Comes after the person's name. */
    did: string;
    /** The address it opens. */
    to: (n: Notification) => string;
}

const project = (n: Notification, tab = "") => `/projects/${n.projectId}${tab}`;
const task = (n: Notification) => `/tasks/${n.itemId}`;
const bug = (n: Notification) => project(n, `/issues?issue=${n.itemId}`);

export const NOTIFICATIONS: Record<NotificationKind, Meaning> = {
    "task-given": { did: "gave you the task", to: task },
    "task-done": { did: "finished the task", to: task },
    "bug-given": { did: "gave you the issue", to: bug },
    "bug-fixed": { did: "fixed the issue you reported,", to: bug },
    "project-added": { did: "added you to the project", to: (n) => project(n) },
    "made-admin": { did: "made you an office admin", to: () => "/people" },
    "two-step-reset": { did: "reset your two-step sign-in. Please turn it on again", to: () => "/account" },
};
