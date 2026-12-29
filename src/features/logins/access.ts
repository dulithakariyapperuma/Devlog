import { differenceInCalendarDays, parseISO } from "date-fns";
import type { Login, LoginKind, Project } from "@/data/mockData";

export const LOGIN_KINDS: Record<LoginKind, { label: string; hint: string; className: string }> = {
    test: { label: "Test", hint: "For trying things out", className: "bg-muted text-muted-foreground" },
    staging: { label: "Staging", hint: "The last check before going live", className: "status-in-progress" },
    live: { label: "Live", hint: "Real clients use it", className: "bg-red-500/10 text-red-700" },
};

/** The same rule as in the database: on the list, or open to everyone and on the project. */
export const canOpenLogin = (login: Login, personId: string, projects: Project[]): boolean =>
    login.personIds.includes(personId) ||
    (login.forEveryone && projects.some((p) => p.id === login.projectId && p.memberIds.includes(personId)));

/** How many days until the password has to change. Negative when it's late. */
export const daysToChange = (login: Login, now = new Date()): number | null =>
    login.changeBy ? differenceInCalendarDays(parseISO(login.changeBy), now) : null;

/** Passwords that have to change within two weeks. */
export const isDueSoon = (login: Login, now = new Date()): boolean => {
    const days = daysToChange(login, now);
    return days !== null && days <= 14;
};

export function changeText(login: Login, now = new Date()): string {
    const days = daysToChange(login, now);
    if (days === null) return "";
    if (login.changeReason) return login.changeReason;
    if (days < 0) return `The password should have changed ${-days} ${days === -1 ? "day" : "days"} ago.`;
    if (days === 0) return "The password should change today.";
    return `The password should change in ${days} ${days === 1 ? "day" : "days"}.`;
}

/** A long random password without letters that look alike. */
export function makePassword(length = 20): string {
    const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789-_!%";
    const limit = 256 - (256 % letters.length); // skip the rest, so every letter is equally likely
    let password = "";
    while (password.length < length) {
        for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
            if (byte < limit && password.length < length) password += letters[byte % letters.length];
        }
    }
    return password;
}
