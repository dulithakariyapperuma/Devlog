// @vitest-environment node
import { ANA, BEN, CAM, ZOE, as, asWithCode, db, fillOffices, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100), PAYROLL = uuid(101), HOSTING = uuid(200);

interface Login { id?: string; project?: string; name?: string; everyone?: boolean; people?: string[]; reminder?: string | null; password?: string }

const saveLogin = (user: string, l: Login = {}, run = asWithCode) =>
    run(user, "select save_login($1, $2, $3, 'https://example.com', 'live', $4, $5, $6, $7)", [
        l.id ?? HOSTING, l.project ?? PORTAL, l.name ?? "Hosting", l.reminder ?? null,
        JSON.stringify({ username: "root", password: l.password ?? "s3cret-one", notes: "" }), l.everyone ?? false, l.people ?? [],
    ]);
const share = (user: string, people: string[], everyone = false) =>
    asWithCode(user, "select set_login_people($1, $2, $3)", [HOSTING, everyone, people]);
const open = async (user: string, id = HOSTING) =>
    (await asWithCode(user, "select open_login($1) as secret", [id]))[0].secret as { password: string };
const history = async (user: string, id = HOSTING) =>
    (await as(user, "select h.action, p.name as who, a.name as about from login_history h left join profiles p on p.id = person_id left join profiles a on a.id = about_id where login_id = $1 order by h.created_at, h.action", [id]))
        .map((h) => [h.action, h.who, h.about].filter(Boolean).join(" "));
const notes = (user: string) => as(user, "select kind, title from notifications order by created_at");

beforeAll(() => startDatabase());
afterAll(() => db.close());
// Ben leads the portal, Cam works on it. Ana is the office admin. Zoe runs another office.
beforeEach(async () => {
    await fillOffices();
    await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN, CAM] });
    await saveProject(ANA, PAYROLL, { name: "Payroll", people: [CAM] });
    await db.exec("delete from notifications");
});

describe("two-step sign-in", () => {
    it("shows nothing to someone who turned it on but gave only a password", async () => {
        await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'verified')", [ANA]);
        for (const table of ["projects", "offices", "office_members", "tasks", "notifications", "direct_messages"]) {
            expect(await as(ANA, `select * from ${table}`), table).toHaveLength(0);
        }
        await expect(as(ANA, "select renew_office_invite()")).rejects.toThrow(/Only an office admin/);
        expect(await asWithCode(ANA, "select * from projects")).toHaveLength(2);
        // An unfinished set-up doesn't lock anyone out.
        await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'unverified')", [BEN]);
        expect(await as(BEN, "select * from projects")).toHaveLength(1);
    });

    it("is needed to save, share or open a login", async () => {
        await expect(saveLogin(BEN, {}, as)).rejects.toThrow(/two-step/);
        await saveLogin(BEN);
        await expect(as(BEN, "select open_login($1)", [HOSTING])).rejects.toThrow(/two-step/);
        await expect(as(BEN, "select set_login_people($1, true, '{}')", [HOSTING])).rejects.toThrow(/two-step/);
    });

    it("can be reset by an admin for a colleague, but not for themselves or another office", async () => {
        await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'verified'), ($2, 'verified')", [CAM, ZOE]);
        await expect(as(ANA, "select reset_two_step($1)", [CAM])).rejects.toThrow(/two-step/);
        await expect(asWithCode(BEN, "select reset_two_step($1)", [CAM])).rejects.toThrow(/Only an office admin/);
        await expect(asWithCode(ANA, "select reset_two_step($1)", [ZOE])).rejects.toThrow(/not in your office/);
        await expect(asWithCode(ANA, "select reset_two_step($1)", [ANA])).rejects.toThrow(/account page/);
        await asWithCode(ANA, "select reset_two_step($1)", [CAM]);
        expect((await db.query("select user_id from auth.mfa_factors")).rows).toEqual([{ user_id: ZOE }]);
        expect(await notes(CAM)).toEqual([{ kind: "two-step-reset", title: "" }]);
    });
});

describe("logins", () => {
    it("opens only for the people on the list, and writes every opening down", async () => {
        await saveLogin(BEN, { password: "s3cret-one" });
        expect((await open(BEN)).password).toBe("s3cret-one");

        // Cam sees that it exists and who has it, but can't open it. Neither can the admin.
        expect(await as(CAM, "select name, kind from logins")).toEqual([{ name: "Hosting", kind: "live" }]);
        expect(await as(CAM, "select person_id from login_access")).toEqual([{ person_id: BEN }]);
        await expect(open(CAM)).rejects.toThrow(/not on this login's list/);
        await expect(open(ANA)).rejects.toThrow(/not on this login's list/);
        expect(await as(CAM, "select * from login_history")).toHaveLength(0);

        // The admin has to add themselves first, where everyone can see it.
        await share(ANA, [BEN, ANA]);
        await open(ANA);
        expect(await history(BEN)).toEqual(["created Ben", "shared Ben Ben", "opened Ben", "shared Ana Ana", "opened Ana"]);
    });

    it("stays hidden from other projects and offices", async () => {
        await saveLogin(ANA, { project: PAYROLL, id: uuid(201) });
        expect(await as(BEN, "select id from logins")).toHaveLength(0);
        for (const table of ["logins", "login_access", "login_history"]) {
            expect(await as(ZOE, `select id from (select ${table === "login_access" ? "login_id as id" : "id"} from ${table}) x`)).toHaveLength(0);
        }
        await expect(open(ZOE, uuid(201))).rejects.toThrow(/not on this login/);
        await expect(asWithCode(ZOE, "select ask_for_login($1)", [uuid(201)])).rejects.toThrow(/gone/);
        await expect(saveLogin(ZOE)).rejects.toThrow(/can't add a login/);
        await expect(saveLogin(BEN, { project: PAYROLL })).rejects.toThrow(/can't add a login/);
        await expect(asWithCode(null as unknown as string, "select open_login($1)", [HOSTING])).rejects.toThrow(/permission denied/);
    });

    it("never gives out the secret, or lets the tables be changed, by any other way", async () => {
        await saveLogin(BEN, { everyone: true });
        await expect(as(CAM, "select secret_id from logins")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "select * from vault.decrypted_secrets")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "insert into login_access (login_id, project_id, person_id) values ($1, $2, $3)", [HOSTING, PORTAL, CAM])).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "update logins set for_everyone = true")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "delete from logins")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "delete from login_history")).rejects.toThrow(/permission denied/);
        await expect(as(CAM, "select private.set_login_access(l, $1, true) from logins l", [CAM])).rejects.toThrow(/permission denied/);
    });

    it("can be open to everyone on the project, but still not quietly to admins", async () => {
        await saveLogin(BEN, { everyone: true });
        await open(CAM);
        await expect(open(ANA)).rejects.toThrow(/not on this login's list/);
        // Taken off the project: no longer.
        await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN] });
        await expect(open(CAM)).rejects.toThrow(/not on this login's list/);
    });

    it("lets only leads and admins choose who opens it, and only people on the list change it", async () => {
        await saveLogin(CAM, { name: "Cam's test account" });
        expect((await as(CAM, "select person_id from login_access"))).toEqual([{ person_id: CAM }]);
        await expect(share(CAM, [CAM, BEN])).rejects.toThrow(/Only the project lead/);
        await saveLogin(CAM, { name: "Test account", password: "s3cret-two", everyone: true, people: [BEN] }); // who can open it stays the same
        expect(await as(CAM, "select name, for_everyone from logins")).toEqual([{ name: "Test account", for_everyone: false }]);
        expect(await as(CAM, "select person_id from login_access")).toHaveLength(1);

        // Not on the list means no overwriting either, lead or not.
        await expect(saveLogin(BEN, { password: "x" })).rejects.toThrow(/not on this login's list/);
        await share(BEN, [BEN]);
        await expect(open(CAM)).rejects.toThrow(/not on this login's list/);
        expect((await open(BEN)).password).toBe("s3cret-two");
    });

    it("always keeps somebody on the list, and only people from the project", async () => {
        await saveLogin(BEN);
        await expect(share(BEN, [])).rejects.toThrow(/at least one person/);
        await expect(share(BEN, [BEN, ZOE])).rejects.toThrow(/not on this project/);
        await expect(saveLogin(BEN, { id: uuid(202), password: "" })).rejects.toThrow(/enter the password/);
        await share(BEN, [], true);
        await open(CAM);
        expect((await history(BEN)).at(-1)).toBe("opened Cam");
    });

    it("doesn't give an old login back to someone who returns to the project", async () => {
        await saveLogin(BEN, { people: [CAM] });
        await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN] });
        await saveProject(BEN, PORTAL, { name: "Portal", leads: [BEN], people: [BEN, CAM] });
        await expect(open(CAM)).rejects.toThrow(/not on this login's list/);
    });

    it("deletes the secret together with the login, the project or the office", async () => {
        const secrets = async () => (await db.query("select 1 from vault.secrets")).rows.length;
        await saveLogin(BEN); await saveLogin(BEN, { id: uuid(202) }); await saveLogin(ZOE, { id: uuid(203), project: await saveProject(ZOE, uuid(300)) });
        expect(await secrets()).toBe(3);
        await expect(asWithCode(CAM, "select delete_login($1)", [HOSTING])).rejects.toThrow(/Only the project lead/);
        await as(BEN, "select delete_login($1)", [HOSTING]);
        expect(await secrets()).toBe(2);
        expect(await as(ANA, "select action from login_history where login_id = $1 and action = 'deleted'", [HOSTING])).toHaveLength(1);
        await as(ANA, "delete from projects where id = $1", [PORTAL]);
        expect(await secrets()).toBe(1);
        await as(ZOE, "select leave_office()");
        expect(await secrets()).toBe(0);
    });

    it("can be asked for, and tells the lead once", async () => {
        await saveLogin(BEN);
        await db.exec("delete from notifications");
        await as(CAM, "select ask_for_login($1)", [HOSTING]);
        await as(CAM, "select ask_for_login($1)", [HOSTING]);
        expect(await notes(BEN)).toEqual([{ kind: "login-asked", title: "Hosting" }]);
        expect(await notes(ANA)).toHaveLength(0); // the project has a lead
        await share(BEN, [BEN, CAM]);
        expect(await notes(CAM)).toEqual([{ kind: "login-shared", title: "Hosting" }]);
    });

    it("can be needed by a task on the same project only", async () => {
        await saveLogin(BEN);
        const task = uuid(400), other = uuid(401);
        await as(BEN, "insert into tasks (id, project_id, title) values ($1, $2, 'Renew it')", [task, PORTAL]);
        await as(CAM, "insert into tasks (id, project_id, title) values ($1, $2, 'Other')", [other, PAYROLL]);
        await as(CAM, "insert into task_needs (task_id, project_id, login_id) values ($1, $2, $3)", [task, PORTAL, HOSTING]);
        await expect(as(CAM, "insert into task_needs (task_id, project_id, login_id) values ($1, $2, $3)", [other, PAYROLL, HOSTING])).rejects.toThrow(/foreign key/);
        await expect(as(CAM, "insert into task_needs (task_id, project_id) values ($1, $2)", [task, PORTAL])).rejects.toThrow(/task_needs_one_thing/);
        await as(BEN, "select delete_login($1)", [HOSTING]);
        expect(await as(CAM, "select * from task_needs")).toHaveLength(0);
    });
});

describe("password reminders and leaving", () => {
    const login = async () => (await as(BEN, "select change_by::text, change_reason from logins where id = $1", [HOSTING]))[0];

    it("marks the logins a leaver knows, until the password is new", async () => {
        await saveLogin(BEN, { people: [CAM] }); await open(CAM);
        await saveLogin(BEN, { id: uuid(202), name: "Never opened", people: [CAM] });
        expect((await as(ANA, "select login_name from logins_known_by($1)", [CAM]))).toEqual([{ login_name: "Hosting" }]);
        expect(await as(BEN, "select * from logins_known_by($1)", [CAM])).toHaveLength(0); // admins only
        expect(await as(ZOE, "select * from logins_known_by($1)", [CAM])).toHaveLength(0);

        await as(ANA, "select remove_office_member($1)", [CAM]);
        expect(await login()).toEqual({ change_by: new Date().toISOString().slice(0, 10), change_reason: "Cam left the office and knows this password." });
        expect(await as(BEN, "select change_by from logins where name = 'Never opened'")).toEqual([{ change_by: null }]);
        expect(await as(ANA, "select login_name from logins_known_by($1)", [CAM])).toHaveLength(1);

        // Saving the same password again doesn't count. A new one does.
        const today = new Date().toISOString().slice(0, 10);
        await saveLogin(BEN, { reminder: today });
        expect((await login()).change_reason).toMatch(/Cam left/);
        await saveLogin(BEN, { reminder: "2099-01-01", password: "brand-new" });
        expect(await login()).toEqual({ change_by: "2099-01-01", change_reason: "" });
        expect(await as(ANA, "select * from logins_known_by($1)", [CAM])).toHaveLength(0);
    });

    it("hands open work to the chosen person and puts them on those projects", async () => {
        await as(CAM, "insert into tasks (id, project_id, title, assignee_id) values ($1, $2, 'Open', $3)", [uuid(400), PAYROLL, CAM]);
        await as(CAM, "insert into tasks (id, project_id, title, assignee_id, status) values ($1, $2, 'Finished', $3, 'done')", [uuid(401), PAYROLL, CAM]);
        await as(CAM, "insert into bug_reports (id, project_id, title, description, module, reported_by_id, assignee_id) values ($1, $2, 'Bug', 'd', 'm', $3, $3)", [uuid(402), PAYROLL, CAM]);
        await expect(as(ANA, "select remove_office_member($1, $2)", [CAM, ZOE])).rejects.toThrow(/still in the office/);
        await expect(as(ANA, "select remove_office_member($1, $1)", [CAM])).rejects.toThrow(/still in the office/);
        await as(ANA, "select remove_office_member($1, $2)", [CAM, BEN]);

        expect(await as(BEN, "select title, assignee_id from tasks order by title")).toEqual([
            { title: "Finished", assignee_id: CAM }, { title: "Open", assignee_id: BEN },
        ]);
        expect(await as(BEN, "select assignee_id from bug_reports")).toEqual([{ assignee_id: BEN }]);
        expect((await notes(BEN)).map((n) => n.kind).sort()).toEqual(["bug-given", "project-added", "task-given"]);
        expect(await as(CAM, "select * from projects")).toHaveLength(0);
    });

    it("leaves the work open for anyone when nobody is chosen", async () => {
        await as(CAM, "insert into tasks (id, project_id, title, assignee_id) values ($1, $2, 'Open', $3)", [uuid(400), PAYROLL, CAM]);
        await as(CAM, "select leave_office()");
        expect(await as(ANA, "select assignee_id from tasks")).toEqual([{ assignee_id: null }]);
        await as(CAM, "select create_office('Cam and Co')"); // free to start again
    });
});
