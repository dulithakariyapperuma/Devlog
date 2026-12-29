// @vitest-environment node
//
// Checks who can open, change and be given work inside one office.
import { ANA, BEN, CAM, ZOE, as, db, fillOffices, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100), OTHER = uuid(101), TASK = uuid(200), LINK = uuid(300), NOTE = uuid(400);

const addTask = (user: string, project: string, assignee: string | null = null, id = TASK) =>
    as(user, "insert into tasks (id, project_id, title, assignee_id, created_by_id) values ($1, $2, 'Renew the SSL certificate', $3, $4) returning id",
        [id, project, assignee, user]);
const addLink = (user: string, project: string, url = "https://docs.google.com/document/d/1", id = LINK) =>
    as(user, "insert into links (id, project_id, title, url, added_by_id) values ($1, $2, 'Client brief', $3, $4) returning id",
        [id, project, url, user]);

const NEW_TABLES = ["tasks", "task_steps", "task_needs", "links"];

describe("the project hub", () => {
    beforeAll(() => startDatabase());
    afterAll(() => db.close());

    // Ana is the office admin. Ben leads the portal. Cam is in the office but on neither project.
    beforeEach(async () => {
        await fillOffices();
        await saveProject(ANA, PORTAL, { leads: [BEN] });
        await saveProject(ANA, OTHER);
        await addTask(BEN, PORTAL, BEN);
        await as(BEN, "insert into task_steps (task_id, project_id, position, text) values ($1, $2, 1, 'Restart the server')", [TASK, PORTAL]);
        await addLink(BEN, PORTAL);
        await as(BEN, "insert into task_needs (task_id, project_id, link_id) values ($1, $2, $3)", [TASK, PORTAL, LINK]);
        await as(BEN, `insert into solution_entries (id, project_id, author_id, title, module, explanation)
                       values ($1, $2, $3, 't', 'm', 'e')`, [NOTE, PORTAL, BEN]);
    });

    it("shows a project only to its people and to office admins", async () => {
        for (const table of [...NEW_TABLES, "solution_entries"]) {
            expect(await as(BEN, `select * from ${table}`), `${table} for the lead`).toHaveLength(1);
            expect(await as(ANA, `select * from ${table}`), `${table} for the admin`).toHaveLength(1);
            expect(await as(CAM, `select * from ${table}`), `${table} for a colleague who is not on it`).toHaveLength(0);
            expect(await as(ZOE, `select * from ${table}`), `${table} for another office`).toHaveLength(0);
        }
        expect(await as(ANA, "select * from projects")).toHaveLength(2);
        expect(await as(BEN, "select id from projects")).toEqual([{ id: PORTAL }]);
        expect(await as(CAM, "select * from projects")).toHaveLength(0);
    });

    it("stops people who are not on a project from changing anything in it", async () => {
        for (const outsider of [CAM, ZOE]) {
            await expect(addTask(outsider, PORTAL, null, uuid(201))).rejects.toThrow(/row-level security/);
            await expect(addLink(outsider, PORTAL, undefined, uuid(301))).rejects.toThrow(/row-level security/);
            await expect(as(outsider, "insert into task_steps (task_id, project_id, position, text) values ($1, $2, 2, 'x')", [TASK, PORTAL]))
                .rejects.toThrow(/row-level security/);
            await expect(as(outsider, "insert into task_needs (task_id, project_id, entry_id) values ($1, $2, $3)", [TASK, PORTAL, NOTE]))
                .rejects.toThrow(/row-level security/);
            await expect(as(outsider, "insert into chat_messages (project_id, author_id, text) values ($1, $2, 'x')", [PORTAL, outsider]))
                .rejects.toThrow(/row-level security/);
            for (const table of [...NEW_TABLES, "solution_entries", "projects"]) {
                expect(await as(outsider, `delete from ${table} returning id`), table).toHaveLength(0);
            }
            expect(await as(outsider, "update tasks set title = 'x' returning id")).toHaveLength(0);
            expect(await as(outsider, "update task_steps set done = true returning id")).toHaveLength(0);
            expect(await as(outsider, "update links set title = 'x' returning id")).toHaveLength(0);
        }
    });

    it("lets leads and admins change a project, and only admins delete it", async () => {
        await saveProject(BEN, PORTAL, { name: "Customer portal", leads: [BEN], people: [CAM] });
        expect(await as(CAM, "select name, client from projects")).toEqual([{ name: "Customer portal", client: "Harbour Foods" }]);

        await expect(saveProject(CAM, PORTAL, { leads: [CAM] })).rejects.toThrow(/Only the project lead or an office admin/);
        await expect(as(CAM, "update projects set name = 'x'")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "update project_members set is_lead = true")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "insert into project_members values ($1, $2)", [OTHER, CAM])).rejects.toThrow(/permission denied/);

        expect(await as(BEN, "delete from projects returning id")).toHaveLength(0);
        expect(await as(ANA, "delete from projects where id = $1 returning id", [PORTAL])).toHaveLength(1);
        expect(await as(ANA, "select * from tasks")).toHaveLength(0);
    });

    it("changes the people on a project all or nothing", async () => {
        await expect(saveProject(BEN, PORTAL, { name: "Half saved", leads: [BEN], people: [ZOE] })).rejects.toThrow(/no longer in the office/);
        expect(await as(BEN, "select name from projects")).toEqual([{ name: "Payroll" }]);

        await saveProject(BEN, PORTAL, { leads: [CAM] }); // Ben hands over and steps out
        expect(await as(BEN, "select * from projects")).toHaveLength(0);
        expect(await as(CAM, "select member_id, is_lead from project_members")).toEqual([{ member_id: CAM, is_lead: true }]);
    });

    it("makes whoever starts a project its lead, unless they are an admin", async () => {
        await saveProject(CAM, uuid(102));
        expect(await as(CAM, "select member_id, is_lead from project_members")).toEqual([{ member_id: CAM, is_lead: true }]);
        await expect(as(null, "select save_project($1, 'x', '', '', 'active', '2026-01-01', null, '{}', '{}')", [uuid(103)]))
            .rejects.toThrow(/permission denied/);
    });

    it("only gives work to people who can open the project", async () => {
        const refused = /not on the project yet/;
        await expect(as(BEN, "update tasks set assignee_id = $1", [CAM])).rejects.toThrow(refused);
        await expect(as(BEN, "update tasks set assignee_id = $1", [ZOE])).rejects.toThrow(refused);
        await expect(addTask(BEN, PORTAL, CAM, uuid(201))).rejects.toThrow(refused);
        await expect(as(BEN, `insert into bug_reports (title, description, project_id, module, reported_by_id, assignee_id)
                              values ('t', 'd', $1, 'm', $2, $3)`, [PORTAL, BEN, CAM])).rejects.toThrow(refused);
        // Admins can open every project, so they can be given work anywhere.
        expect(await as(BEN, "update tasks set assignee_id = $1 returning id", [ANA])).toHaveLength(1);

        // A task that belongs to someone who has left the project can still be edited.
        await as(BEN, "update tasks set assignee_id = $1", [BEN]);
        await saveProject(ANA, PORTAL, { leads: [CAM] });
        expect(await as(CAM, "update tasks set title = 'New title' returning assignee_id")).toEqual([{ assignee_id: BEN }]);
    });

    it("writes down who ticked a step", async () => {
        await as(ANA, "update task_steps set done = true");
        expect(await as(BEN, "select done_by_id, done_at is not null as timed from task_steps")).toEqual([{ done_by_id: ANA, timed: true }]);
        await as(BEN, "update task_steps set text = 'Restart it'"); // other changes keep the name
        expect(await as(BEN, "select done_by_id from task_steps")).toEqual([{ done_by_id: ANA }]);
        await expect(as(BEN, "update task_steps set done_by_id = $1", [CAM])).rejects.toThrow(/permission denied/);
        await as(BEN, "update task_steps set done = false");
        expect(await as(BEN, "select done_by_id, done_at from task_steps")).toEqual([{ done_by_id: null, done_at: null }]);
    });

    it("keeps a task's files and notes inside its own project", async () => {
        await addLink(ANA, OTHER, "https://example.com", uuid(301));
        await expect(as(ANA, "insert into task_needs (task_id, project_id, link_id) values ($1, $2, $3)", [TASK, PORTAL, uuid(301)]))
            .rejects.toThrow(/foreign key/);
        await expect(as(ANA, "insert into task_needs (task_id, project_id, link_id) values ($1, $2, $3)", [TASK, OTHER, uuid(301)]))
            .rejects.toThrow(/foreign key/);
        await expect(as(BEN, "insert into task_needs (task_id, project_id) values ($1, $2)", [TASK, PORTAL])).rejects.toThrow(/check constraint/);
        // Deleting a link takes it off the task, and leaves the task alone.
        await as(BEN, "delete from links");
        expect(await as(BEN, "select * from task_needs")).toHaveLength(0);
        expect(await as(BEN, "select * from tasks")).toHaveLength(1);
    });

    it("refuses links that could run code, and faked names", async () => {
        for (const url of ["javascript:alert(1)", " https://x.com", "data:text/html,x", "docs.google.com"]) {
            await expect(addLink(BEN, PORTAL, url, uuid(302)), url).rejects.toThrow(/check constraint/);
        }
        await expect(as(BEN, "insert into links (project_id, title, url, added_by_id) values ($1, 't', 'https://x.com', $2)", [PORTAL, ANA]))
            .rejects.toThrow(/row-level security/);
        await expect(as(BEN, "insert into tasks (project_id, title, created_by_id) values ($1, 't', $2)", [PORTAL, ANA]))
            .rejects.toThrow(/row-level security/);
        await expect(as(BEN, "update tasks set project_id = $1", [OTHER])).rejects.toThrow(/permission denied/);
    });
});
