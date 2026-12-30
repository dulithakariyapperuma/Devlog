import { isSettled, momentDone, projectHistory } from "@/features/notes/history";
import type { BugReport, SolutionEntry, TeamMember } from "@/data/mockData";

const WHO = { id: "1", name: "Ana", avatar: "AN", role: "Dev", email: "a@b.c", password: "x" } as TeamMember;

const note = (id: string, day: string, status: SolutionEntry["status"] = "resolved"): SolutionEntry => ({
    id, author: WHO, status, title: `Note ${id}`, module: "Backend",
    explanation: "what happened", timestamp: new Date(day),
});

const issue = (id: string, day: string, status: BugReport["status"] = "open"): BugReport => ({
    id, title: `Issue ${id}`, description: "broken", severity: "medium", priority: "normal", status,
    projectId: "p1", module: "Backend", reportedById: "1",
    timestamp: new Date(day), updatedAt: new Date(day),
});

describe("the project's timeline", () => {
    it("puts notes and issues in one list, newest first", () => {
        const moments = projectHistory(
            [note("n1", "2026-03-01"), note("n2", "2026-05-01")],
            [issue("i1", "2026-04-01")]
        );
        expect(moments.map((m) => m.id)).toEqual(["note-n2", "issue-i1", "note-n1"]);
    });

    it("shows only notes, or only issues, when asked", () => {
        const notes = [note("n1", "2026-03-01")];
        const issues = [issue("i1", "2026-04-01")];
        expect(projectHistory(notes, issues, "notes").map((m) => m.kind)).toEqual(["note"]);
        expect(projectHistory(notes, issues, "issues").map((m) => m.kind)).toEqual(["issue"]);
        expect(projectHistory(notes, issues, "all")).toHaveLength(2);
    });

    it("places an issue when it was reported, not when it was last touched", () => {
        const old = issue("i1", "2026-01-01");
        old.updatedAt = new Date("2026-12-01");
        const moments = projectHistory([note("n1", "2026-06-01")], [old]);
        expect(moments.map((m) => m.id)).toEqual(["note-n1", "issue-i1"]);
    });

    it("has nothing to show for an empty project", () => {
        expect(projectHistory([], [])).toEqual([]);
    });

    it("counts a fixed or closed issue as settled, and an open one as not", () => {
        expect(isSettled(issue("a", "2026-01-01", "resolved"))).toBe(true);
        expect(isSettled(issue("b", "2026-01-01", "closed"))).toBe(true);
        expect(isSettled(issue("c", "2026-01-01", "open"))).toBe(false);
        expect(isSettled(issue("d", "2026-01-01", "in-review"))).toBe(false);
    });

    it("marks a moment finished by the right rule for its kind", () => {
        const [solvedNote] = projectHistory([note("n1", "2026-01-01", "resolved")], []);
        const [openNote] = projectHistory([note("n2", "2026-01-01", "in-progress")], []);
        const [fixedIssue] = projectHistory([], [issue("i1", "2026-01-01", "resolved")]);
        const [openIssue] = projectHistory([], [issue("i2", "2026-01-01", "open")]);
        expect(momentDone(solvedNote)).toBe(true);
        expect(momentDone(openNote)).toBe(false);
        expect(momentDone(fixedIssue)).toBe(true);
        expect(momentDone(openIssue)).toBe(false);
    });
});
