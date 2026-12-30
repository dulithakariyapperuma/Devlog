/**
 * pastWork.ts
 * Puts bug reports and notes into the one shape the matcher reads.
 */
import type { BugReport, SolutionEntry } from "@/data/mockData";
import { STATUSES } from "@/features/bugs/labels";
import type { PastItem } from "./similar";

/** Bug reports from one project, ready to match against. */
export const bugsAsPast = (bugs: BugReport[], projectId: string): PastItem[] =>
    bugs
        .filter((bug) => bug.projectId === projectId)
        .map((bug) => ({
            id: bug.id,
            kind: "Bug" as const,
            title: bug.title,
            area: bug.module,
            text: [bug.description, bug.stepsToReproduce, bug.expectedBehavior, bug.actualBehavior]
                .filter(Boolean).join(" "),
            solved: bug.status === "resolved" || bug.status === "closed",
            statusLabel: STATUSES[bug.status].label,
            when: bug.timestamp,
            whoId: bug.reportedById,
            to: `/projects/${bug.projectId}/issues?issue=${bug.id}`,
        }));

/** The project's notes, ready to match against. */
export const notesAsPast = (entries: SolutionEntry[], projectId: string): PastItem[] =>
    entries.map((entry) => ({
        id: entry.id,
        kind: "Note" as const,
        title: entry.title,
        area: entry.module,
        text: [entry.explanation, entry.errorMessage, entry.codeSnippet].filter(Boolean).join(" "),
        solved: entry.status === "resolved",
        statusLabel: entry.status === "resolved" ? "Solved" : "Being worked on",
        when: entry.timestamp,
        whoId: entry.author?.id,
        to: `/projects/${projectId}/notes?note=${entry.id}`,
    }));
