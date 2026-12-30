/**
 * history.ts
 * The project's whole story in one list: what broke, and what was learned.
 *
 * Notes and issues were two separate lists, so the record of a problem sat in
 * one place and the fix for it in another. Read together, in the order they
 * happened, they are the project's history — which is what someone new, or
 * someone coming back to it after six months, actually needs.
 */
import type { BugReport, SolutionEntry } from "@/data/mockData";

/** One thing that happened, whichever kind it is. */
export type Moment =
    | { kind: "note"; id: string; at: Date; entry: SolutionEntry }
    | { kind: "issue"; id: string; at: Date; issue: BugReport };

/** Which parts of the history to show. */
export type Showing = "all" | "notes" | "issues";

export const SHOWING: [Showing, string][] = [["all", "Everything"], ["notes", "Notes"], ["issues", "Issues"]];

/**
 * The project's notes and issues together, newest first.
 *
 * An issue sits at the moment it was reported, not the moment it was last
 * touched, so the order tells the story as it happened.
 */
export function projectHistory(
    entries: SolutionEntry[],
    issues: BugReport[],
    showing: Showing = "all"
): Moment[] {
    const moments: Moment[] = [];

    if (showing !== "issues") {
        entries.forEach((entry) => moments.push({ kind: "note", id: `note-${entry.id}`, at: entry.timestamp, entry }));
    }
    if (showing !== "notes") {
        issues.forEach((issue) => moments.push({ kind: "issue", id: `issue-${issue.id}`, at: issue.timestamp, issue }));
    }

    return moments.sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** True once an issue is behind the team. */
export const isSettled = (issue: BugReport) => issue.status === "resolved" || issue.status === "closed";

/** Whether a moment reads as finished, which decides the colour of its dot. */
export const momentDone = (moment: Moment): boolean =>
    moment.kind === "note" ? moment.entry.status === "resolved" : isSettled(moment.issue);
