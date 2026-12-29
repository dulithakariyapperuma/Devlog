// @vitest-environment node
//
// Runs the newest database file on a database that people already use.
import { ANA, BEN, CAM, as, asWithCode, db, fillOffices, migrations, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100), TASK = uuid(200), LINK = uuid(300), BUG = uuid(500), LOGIN = uuid(600);

it("adds logins and guides without losing anyone's work or access", async () => {
    await startDatabase(4);
    await fillOffices();
    await saveProject(ANA, PORTAL, { leads: [BEN], people: [CAM] });
    await as(BEN, "insert into tasks (id, project_id, title, assignee_id, created_by_id) values ($1, $2, 'Renew it', $3, $4)", [TASK, PORTAL, CAM, BEN]);
    await as(BEN, "insert into task_steps (task_id, project_id, position, text) values ($1, $2, 1, 'First')", [TASK, PORTAL]);
    await as(BEN, "insert into links (id, project_id, title, url, added_by_id) values ($1, $2, 'Brief', 'https://example.com', $3)", [LINK, PORTAL, BEN]);
    await as(BEN, "insert into task_needs (task_id, project_id, link_id) values ($1, $2, $3)", [TASK, PORTAL, LINK]);
    await as(CAM, `insert into bug_reports (id, title, description, severity, priority, status, project_id, module, reported_by_id)
                   values ($1, 't', 'd', 'high', 'high', 'open', $2, 'm', $3)`, [BUG, PORTAL, CAM]);

    for (const sql of migrations.slice(4)) await db.exec(sql);

    // Everything is still there, for the same people.
    for (const table of ["tasks", "task_steps", "links", "task_needs", "bug_reports"]) {
        expect(await as(CAM, `select id from ${table}`), table).toHaveLength(1);
    }
    expect(await as(CAM, "select start_here from projects")).toEqual([{ start_here: "" }]);
    expect(await as(CAM, "select pinned from links")).toEqual([{ pinned: false }]);
    expect(await as(ANA, "select user_id from office_members where is_admin")).toEqual([{ user_id: ANA }]);
    expect(await as(CAM, "select id from notifications")).toHaveLength(0); // no old news

    // And the new parts work with the old work.
    await as(CAM, "update task_steps set done = true");
    await asWithCode(BEN, "select save_login($1, $2, 'Server', '', 'live', null, $3)", [LOGIN, PORTAL, JSON.stringify({ username: "u", password: "p", notes: "" })]);
    await as(BEN, "insert into task_needs (task_id, project_id, login_id) values ($1, $2, $3)", [TASK, PORTAL, LOGIN]);
    expect(await as(CAM, "select name from logins")).toEqual([{ name: "Server" }]);
    await as(ANA, "select remove_office_member($1, $2)", [CAM, BEN]);
    expect(await as(BEN, "select assignee_id from tasks")).toEqual([{ assignee_id: BEN }]);
    await db.close();
}, 20_000);
