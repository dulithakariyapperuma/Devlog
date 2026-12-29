// @vitest-environment node
import { ANA, BEN, CAM, ZOE, as, db, fillOffices, invite, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100), TASK = uuid(400);
const notes = async (user: string) => (await as(user, "select kind, title from notifications order by created_at, kind")).map((n) => `${n.kind} ${n.title}`);

beforeAll(() => startDatabase());
afterAll(() => db.close());
beforeEach(async () => {
    await fillOffices();
    await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN, CAM] });
});

describe("admins", () => {
    it("can share the job, but an office never ends up without one", async () => {
        await expect(as(BEN, "select set_office_admin($1, true)", [BEN])).rejects.toThrow(/Only an office admin/);
        await expect(as(ANA, "select set_office_admin($1, true)", [ZOE])).rejects.toThrow(/not in your office/);
        await expect(as(ANA, "select set_office_admin($1, false)", [ANA])).rejects.toThrow(/at least one admin/);
        await expect(as(ANA, "select leave_office()")).rejects.toThrow(/only admin/);

        await as(ANA, "select set_office_admin($1, true)", [CAM]);
        expect(await notes(CAM)).toContain("made-admin ");
        await as(CAM, "select set_office_admin($1, false)", [ANA]);
        await expect(as(ANA, "select renew_office_invite()")).rejects.toThrow(/Only an office admin/);
        await as(ANA, "select leave_office()");
        expect(await as(CAM, "select user_id from office_members where removed_at is null order by user_id")).toEqual([{ user_id: BEN }, { user_id: CAM }]);
    });

    it("can come back with a new invite, as a normal member", async () => {
        await as(ANA, "select set_office_admin($1, true)", [CAM]);
        const old = await invite(ANA);
        await as(CAM, "select leave_office()");
        await expect(as(CAM, "select join_office($1)", [old])).rejects.toThrow(/not valid/);
        await as(CAM, "select join_office($1)", [await invite(ANA)]);
        expect(await as(CAM, "select is_admin from office_members where user_id = $1", [CAM])).toEqual([{ is_admin: false }]);
        expect(await as(CAM, "select * from projects")).toHaveLength(0);
    });

    it("deletes the office with everything in it when the last person leaves", async () => {
        await saveProject(ZOE, uuid(300), { name: "Alone" });
        await as(ZOE, "select leave_office()");
        expect((await db.query("select name from offices")).rows).toEqual([{ name: "Office One" }]);
        expect((await db.query("select name from projects")).rows).toEqual([{ name: "Portal" }]);
    });
});

describe("teams", () => {
    it("are made by admins, from people in the office", async () => {
        const team = uuid(500);
        await expect(as(BEN, "select save_team($1, 'QA', $2)", [team, [BEN]])).rejects.toThrow(/Only an office admin/);
        await as(ANA, "select save_team($1, 'QA', $2)", [team, [BEN, CAM, ZOE]]);
        expect(await as(BEN, "select person_id from team_members order by person_id")).toEqual([{ person_id: BEN }, { person_id: CAM }]);
        expect(await as(ZOE, "select * from teams")).toHaveLength(0);
        await expect(as(ANA, "select save_team($1, ' qa ', '{}')", [uuid(501)])).rejects.toThrow(/already a team/);
        await expect(as(ZOE, "select save_team($1, 'Mine now', '{}')", [team])).rejects.toThrow(/not in your office/);
        await as(ANA, "select save_team($1, 'Testers', $2)", [team, [CAM]]);
        await as(ANA, "select remove_office_member($1)", [CAM]);
        expect(await as(ANA, "select * from team_members")).toHaveLength(0);
        await as(BEN, "delete from teams");
        expect(await as(ANA, "select name from teams")).toEqual([{ name: "Testers" }]);
        await as(ANA, "delete from teams");
        expect(await as(ANA, "select name from teams")).toHaveLength(0);
    });
});

describe("guides, start here and pinned links", () => {
    it("belong to the people on the project", async () => {
        await as(CAM, "insert into guides (project_id, title, steps) values ($1, 'Renew SSL', $2)", [PORTAL, ["Download", "Upload"]]);
        await as(CAM, "select save_start_here($1, 'Run npm install')", [PORTAL]);
        await as(BEN, "insert into links (project_id, title, url) values ($1, 'Brief', 'https://example.com')", [PORTAL]);
        await as(CAM, "update links set pinned = true");
        expect(await as(BEN, "select g.steps, p.start_here, l.pinned from guides g join projects p on p.id = g.project_id join links l on l.project_id = p.id"))
            .toEqual([{ steps: ["Download", "Upload"], start_here: "Run npm install", pinned: true }]);

        expect(await as(ZOE, "select * from guides")).toHaveLength(0);
        await expect(as(ZOE, "select save_start_here($1, 'x')", [PORTAL])).rejects.toThrow(/can't change/);
        await expect(as(ZOE, "insert into guides (project_id, title, steps) values ($1, 'x', '{a}')", [PORTAL])).rejects.toThrow(/row-level security/);
        await expect(as(CAM, "insert into guides (project_id, title, steps) values ($1, 'Empty', '{}')", [PORTAL])).rejects.toThrow(/check/);
    });
});

describe("notifications", () => {
    it("tell people about work from others, never about their own", async () => {
        expect(await notes(CAM)).toEqual(["project-added Portal"]);
        await as(BEN, "insert into tasks (id, project_id, title, assignee_id) values ($1, $2, 'Renew SSL', $3)", [TASK, PORTAL, CAM]);
        await as(CAM, "update tasks set status = 'done'");
        await as(CAM, "insert into bug_reports (project_id, title, description, module, reported_by_id, assignee_id) values ($1, 'Broken', 'd', 'm', $2, $3)", [PORTAL, CAM, BEN]);
        await as(BEN, "update bug_reports set status = 'resolved'");
        await as(BEN, "update tasks set assignee_id = $1", [BEN]);
        expect(await notes(CAM)).toEqual(["project-added Portal", "task-given Renew SSL", "bug-fixed Broken"]);
        expect(await notes(BEN)).toEqual(["task-done Renew SSL", "bug-given Broken"]);
    });

    it("are private, can only be marked as read, and never point at something gone", async () => {
        await as(BEN, "insert into tasks (id, project_id, title, assignee_id) values ($1, $2, 'Renew SSL', $3)", [TASK, PORTAL, CAM]);
        expect(await as(ANA, "select * from notifications where person_id = $1", [CAM])).toHaveLength(0);
        await as(ANA, "update notifications set read_at = now()");
        expect(await as(CAM, "select * from notifications where read_at is null")).toHaveLength(2);
        await expect(as(CAM, "update notifications set title = 'x'")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "insert into notifications (office_id, person_id, kind) select office_id, $1, 'task-given' from notifications", [ANA])).rejects.toThrow(/permission denied/);
        await as(BEN, "delete from tasks");
        expect(await notes(CAM)).toEqual(["project-added Portal"]);
        await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN] });
        expect(await notes(CAM)).toEqual([]); // off the project, so its name is private again
    });
});
