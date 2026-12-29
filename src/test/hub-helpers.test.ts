import { initialProjects, teamMembers, type Guide, type Login, type Task } from "@/data/mockData";
import { canOpenLogin, changeText, isDueSoon, makePassword } from "@/features/logins/access";
import { changed, loadAll } from "@/lib/db";
import { messageOf } from "@/lib/errors";
import { cleanUrl, linkKind } from "@/features/files/linkKind";
import { recentChanges } from "@/features/projects/activity";
import { searchAll } from "@/features/search/search";
import { assignmentEmail, gmailUrl, mailAppUrl, inviteEmail } from "@/lib/emails";
import { dueLabel, isLate } from "@/features/tasks/dueDate";
import { linesToSteps } from "@/features/tasks/steps";
import { taskPatchToRow } from "@/features/tasks/taskService";

const task: Task = {
    id: "t1", projectId: "proj-2", title: "Renew the\nSSL certificate & key", details: "Secret plan", status: "todo",
    dueDate: "2027-01-08", createdById: "1", createdAt: new Date("2027-01-01T10:00"), needs: [],
    steps: [{ id: "s1", position: 1, text: "Restart it", done: true, doneById: "3", doneAt: new Date("2027-01-02T10:00") }],
};

describe("the assignment email", () => {
    const [ana, ben] = [{ ...teamMembers[0], name: "Ana Silva" }, { ...teamMembers[1], name: "Ben Okoro", email: "ben+work@example.com" }];
    const email = assignmentEmail(task, { ...initialProjects[1], name: "Customer portal" }, ben, ana, "https://devlog.example/tasks/t1");

    it("says what, when and where, and leaves out the details", () => {
        expect(email.subject).toBe("New task for you: Renew the SSL certificate & key (Customer portal)");
        expect(email.body).toContain("Hi Ben,\n\nAna gave you a task in DevLog.");
        expect(email.body).toContain("Due: Friday 8 January 2027\nSteps: 1");
        expect(email.body).toContain("https://devlog.example/tasks/t1");
        expect(email.body).not.toContain("Secret plan");
    });

    it("reaches Gmail and other mail apps unchanged", () => {
        const gmail = new URL(gmailUrl(email));
        expect(gmail.origin).toBe("https://mail.google.com");
        expect(gmail.searchParams.get("to")).toBe("ben+work@example.com");
        expect(gmail.searchParams.get("su")).toBe(email.subject);
        expect(gmail.searchParams.get("body")).toBe(email.body);

        const [address, query] = mailAppUrl(email).replace("mailto:", "").split("?");
        expect(decodeURIComponent(address)).toBe("ben+work@example.com");
        expect(query).not.toContain("+"); // mail apps show a plus sign, not a space
        expect(decodeURIComponent(query.split("&body=")[1])).toBe(email.body.replace(/\n/g, "\r\n"));
    });
});

describe("links", () => {
    it("tidies web addresses and refuses anything that could run code or hold a password", () => {
        expect(cleanUrl(" docs.google.com/document/d/1 ")).toBe("https://docs.google.com/document/d/1");
        expect(cleanUrl("http://example.com/a?b=1#c")).toBe("http://example.com/a?b=1#c");
        for (const bad of ["", "hello", "javascript:alert(1)", "data:text/html,x", "two words.com", "https://", "https://ana:secret@example.com"]) {
            expect(cleanUrl(bad), bad).toBeNull();
        }
    });

    it("recognises where a link goes", () => {
        const label = (url: string) => linkKind(url).label;
        expect(label("https://docs.google.com/document/d/1")).toBe("Google Doc");
        expect(label("https://docs.google.com/spreadsheets/d/1")).toBe("Google Sheet");
        expect(label("https://docs.google.com/presentation/d/1")).toBe("Google Slides");
        expect(label("https://drive.google.com/drive/folders/1")).toBe("Drive folder");
        expect(label("https://github.com/a/b")).toBe("GitHub");
        expect(label("https://www.figma.com/file/1")).toBe("Figma");
        expect(label("https://github.com.evil.example/a")).toBe("github.com.evil.example");
        expect(label("https:// broken")).toBe("Link");
    });
});

describe("tasks", () => {
    it("turns a pasted list into steps", () => {
        expect(linesToSteps("1. Download it\n  - Upload it\n\n* [ ] Restart 2 servers\n- [x] Check\n3 people must agree\n-5 degrees"))
            .toEqual(["Download it", "Upload it", "Restart 2 servers", "Check", "3 people must agree", "-5 degrees"]);
    });

    it("counts a task as late only after its day is over", () => {
        const at = (time: string) => new Date(time);
        expect(isLate(task, at("2027-01-08T23:59"))).toBe(false);
        expect(isLate(task, at("2027-01-09T00:01"))).toBe(true);
        expect(isLate({ ...task, status: "done" }, at("2027-01-09T00:01"))).toBe(false);
        expect(dueLabel("2027-01-08", at("2027-01-08T23:59"))).toBe("Today");
        expect(dueLabel("2027-01-08", at("2027-01-07T00:01"))).toBe("Tomorrow");
        expect(dueLabel("2027-01-08", at("2026-12-29T12:00"))).toBe("8 Jan 2027");
    });

    it("sends only what changed, and clears what was emptied", () => {
        expect(taskPatchToRow({ status: "done" })).toEqual({ status: "done" });
        expect(taskPatchToRow({ assigneeId: undefined, dueDate: undefined })).toEqual({ assignee_id: null, due_date: null });
    });
});

const guide: Guide = { id: "g1", projectId: "proj-2", title: "Release", details: "", steps: ["Tag the version"], createdAt: new Date("2027-01-02T10:00") };
const login: Login = {
    id: "s1", projectId: "proj-2", name: "Staging server", url: "https://staging.example.com", kind: "staging", forEveryone: false,
    personIds: ["1"], changeReason: "", passwordChangedAt: new Date("2027-01-01T10:00"), createdAt: new Date("2027-01-01T10:00"),
};

describe("finding things", () => {
    const project = { ...initialProjects[1], entries: [] };
    const links = [{ id: "l1", projectId: "proj-2", title: "Client brief", url: "https://docs.google.com/document/d/1", pinned: false, createdAt: new Date("2027-01-03T10:00") }];
    const workspace = { projects: [project], tasks: [task], links, bugs: [], guides: [guide], logins: [login] };

    it("needs every word, in any order, and looks inside steps", () => {
        expect(searchAll("certificate renew", workspace).map((r) => r.to)).toEqual(["/tasks/t1"]);
        expect(searchAll("restart", workspace)).toHaveLength(1);
        expect(searchAll("brief", workspace)[0]).toMatchObject({ kind: "File", isExternal: true });
        expect(searchAll("certificate brief", workspace)).toHaveLength(0);
        expect(searchAll("  ", workspace)).toHaveLength(0);
        expect(searchAll("staging password", workspace).map((r) => r.to)).toEqual(["/projects/proj-2/logins?login=s1"]);
        expect(searchAll("tag version", workspace).map((r) => r.kind)).toEqual(["Guide"]);
    });

    it("lists the newest changes first, with who did them", () => {
        expect(recentChanges(workspace, 10).map((c) => [c.what, c.whoId])).toEqual([
            ["added the link", undefined], ["finished the step", "3"], ["wrote the guide", undefined], ["added the task", "1"], ["added the login", undefined],
        ]);
        expect(recentChanges(workspace, 1)).toHaveLength(1);
    });
});

describe("logins", () => {
    const project = { ...initialProjects[1], id: "proj-2", memberIds: ["1", "3"] };

    it("open for the people on the list, or for everyone on the project", () => {
        expect(canOpenLogin(login, "1", [project])).toBe(true);
        expect(canOpenLogin(login, "3", [project])).toBe(false);
        expect(canOpenLogin({ ...login, forEveryone: true }, "3", [project])).toBe(true);
        expect(canOpenLogin({ ...login, forEveryone: true }, "2", [project])).toBe(false); // an admin who is not on it
    });

    it("remind two weeks before the password should change", () => {
        const now = new Date("2027-01-10T12:00");
        const due = (changeBy?: string) => isDueSoon({ ...login, changeBy }, now);
        expect([due(), due("2027-01-25"), due("2027-01-24"), due("2027-01-09")]).toEqual([false, false, true, true]);
        expect(changeText({ ...login, changeBy: "2027-01-11" }, now)).toBe("The password should change in 1 day.");
        expect(changeText({ ...login, changeBy: "2027-01-10" }, now)).toBe("The password should change today.");
        expect(changeText({ ...login, changeBy: "2027-01-08" }, now)).toBe("The password should have changed 2 days ago.");
        expect(changeText({ ...login, changeBy: "2027-01-08", changeReason: "Cam left." }, now)).toBe("Cam left.");
    });

    it("get strong passwords", () => {
        const made = Array.from({ length: 50 }, () => makePassword());
        expect(new Set(made).size).toBe(50);
        expect(made.every((p) => p.length === 20)).toBe(true);
    });
});

describe("messages", () => {
    it("say what to do instead of showing a technical error", () => {
        expect(messageOf(new TypeError("Failed to fetch"))).toMatch(/no connection/);
        expect(messageOf({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe("The email or password is not right.");
        expect(messageOf({ code: "P0001", message: "This login is gone." })).toBe("This login is gone.");
        expect(messageOf({ code: "unexpected_failure", message: "Error sending recovery email" })).toMatch(/email service/);
        expect(messageOf(undefined)).toMatch(/Something went wrong/);
    });

    it("write invites without a receiver, so the sender adds them", () => {
        const email = inviteEmail("Lakeside\nOffice", teamMembers[0], "https://app.example.com/?invite=abc", new Date("2027-01-08T12:00"));
        expect(email.subject).toBe("Join Lakeside Office on DevLog");
        expect(email.to).toBe("");
        expect(email.body).toContain("https://app.example.com/?invite=abc");
        expect(email.body).toContain("Friday 8 January 2027");
    });
});

describe("loading everything", () => {
    it("asks for page after page until the last one", async () => {
        const rows = Array.from({ length: 2500 }, (_, i) => i);
        const asked: number[] = [];
        const all = await loadAll(async (from, to) => { asked.push(from); return { data: rows.slice(from, to + 1), error: null }; });
        expect(all).toEqual(rows);
        expect(asked).toEqual([0, 1000, 2000]);
    });

    it("doesn't call it saved when the row was gone", async () => {
        await expect(changed(Promise.resolve({ error: null, count: 0 }))).rejects.toThrow(/deleted/);
        await expect(changed(Promise.resolve({ error: null, count: 1 }))).resolves.toBeUndefined();
    });
});
