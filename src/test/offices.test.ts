// @vitest-environment node
//
// Runs the real migrations in an in-process Postgres and checks that offices
// cannot reach each other's data. No Supabase project or network is needed.
import { PGlite } from "@electric-sql/pglite";

const files = import.meta.glob<string>("../../supabase/migrations/*.sql", {
    query: "?raw", import: "default", eager: true,
});
const migrations = Object.keys(files).sort().map((path) => files[path]);

// The parts of a Supabase project the migrations rely on. Supabase grants the
// API roles access to every new table, so the tests do the same.
const SUPABASE = `
    create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    create schema auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create publication supabase_realtime;
`;

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = uuid(1), BEN = uuid(2), CAM = uuid(3), ZOE = uuid(9);

let db: PGlite;

type Row = Record<string, unknown>;

/** Run one statement the way the API would: as this signed-in user. */
function as(user: string | null, sql: string, params: unknown[] = []): Promise<Row[]> {
    return db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ""]);
        await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
        return (await tx.query<Row>(sql, params)).rows;
    });
}

const signUp = (id: string, name: string) =>
    db.query("insert into auth.users values ($1, $2, $3)", [
        id, `${name.toLowerCase()}@example.com`, JSON.stringify({ name, avatar: name.slice(0, 2).toUpperCase() }),
    ]);

const invite = async (admin: string) =>
    (await as(admin, "select code from renew_office_invite()"))[0].code as string;

const addProject = async (user: string, name: string) =>
    (await as(user, "insert into projects (name) values ($1) returning id", [name]))[0].id as string;

const addEntry = (user: string, project: string, author = user) =>
    as(user, `insert into solution_entries (project_id, author_id, title, module, explanation)
              values ($1, $2, 'Printer offline', 'Admin', 'Restart the spooler') returning id`, [project, author]);

const addBug = (user: string, project: string, assignee: string | null = null) =>
    as(user, `insert into bug_reports (title, description, project_id, module, reported_by_id, assignee_id)
              values ('Broken form', 'It fails', $1, 'HR', $2, $3) returning id`, [project, user, assignee]);

describe("private office spaces", () => {
    let project: string;

    // Office one: Ana (admin), Ben, Cam. Office two: Zoe (admin).
    beforeAll(async () => {
        db = new PGlite();
        await db.exec(SUPABASE);
        for (const sql of migrations) await db.exec(sql);
    });
    afterAll(() => db.close());

    beforeEach(async () => {
        await db.exec("truncate auth.users, offices cascade");
        await signUp(ANA, "Ana"); await signUp(BEN, "Ben"); await signUp(CAM, "Cam"); await signUp(ZOE, "Zoe");
        await as(ANA, "select create_office('Office One')");
        await as(ZOE, "select create_office('Office Two')");
        const code = await invite(ANA);
        await as(BEN, "select join_office($1)", [code]);
        await as(CAM, "select join_office($1)", [code]);

        project = await addProject(ANA, "Payroll");
        await as(ANA, "insert into project_members values ($1, $2)", [project, BEN]);
        await addEntry(BEN, project);
        await addBug(ANA, project, BEN);
        await as(ANA, "insert into chat_messages (project_id, author_id, text) values ($1, $2, 'hi all')", [project, ANA]);
        await as(ANA, "insert into direct_messages (sender_id, recipient_id, text) values ($1, $2, 'private')", [ANA, BEN]);
    });

    const tables = async () =>
        (await db.query<{ name: string; rls: boolean }>(
            "select relname as name, relrowsecurity as rls from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'"
        )).rows;

    it("shows people everything in their own office", async () => {
        for (const table of ["projects", "project_members", "solution_entries", "bug_reports", "chat_messages"]) {
            expect(await as(CAM, `select * from ${table}`), table).toHaveLength(1);
        }
        expect(await as(CAM, "select * from profiles")).toHaveLength(3);
    });

    it("hides every table from other offices and from signed-out visitors", async () => {
        const all = await tables();
        expect(all.length).toBeGreaterThanOrEqual(10);
        for (const { name, rls } of all) {
            expect(rls, `${name} has access rules switched on`).toBe(true);
            await expect(as(null, `select * from ${name}`), `${name} signed out`).rejects.toThrow(/permission denied/);
        }
        for (const { name } of all) {
            const mine = { offices: 1, office_members: 1, profiles: 1 }[name] ?? 0;
            expect(await as(ZOE, `select * from ${name}`), `${name} from another office`).toHaveLength(mine);
        }
    });

    it("stops other offices from changing anything", async () => {
        await expect(addEntry(ZOE, project)).rejects.toThrow(/row-level security/);
        await expect(addBug(ZOE, project)).rejects.toThrow(/row-level security/);
        await expect(as(ZOE, "insert into chat_messages (project_id, author_id, text) values ($1, $2, 'x')", [project, ZOE]))
            .rejects.toThrow(/row-level security/);
        await expect(as(ZOE, "insert into project_members values ($1, $2)", [project, ZOE])).rejects.toThrow(/row-level security/);
        await expect(as(ZOE, "insert into direct_messages (sender_id, recipient_id, text) values ($1, $2, 'x')", [ZOE, ANA]))
            .rejects.toThrow(/row-level security/);
        for (const table of ["projects", "project_members", "solution_entries", "bug_reports"]) {
            const key = table === "project_members" ? "project_id" : "id";
            expect(await as(ZOE, `delete from ${table} returning ${key}`), table).toHaveLength(0);
        }
        expect(await as(ZOE, "update projects set name = 'taken' returning id")).toHaveLength(0);
        await expect(as(ZOE, "select remove_office_member($1)", [BEN])).rejects.toThrow(/not in your office/);
    });

    it("stops people from promoting themselves, moving projects or faking authors", async () => {
        await expect(as(BEN, "update office_members set is_admin = true")).rejects.toThrow(/permission denied/);
        await expect(as(BEN, "insert into office_members select id, $1, true from offices", [BEN])).rejects.toThrow(/permission denied/);
        await expect(as(BEN, "update projects set office_id = gen_random_uuid()")).rejects.toThrow(/permission denied/);
        await expect(as(BEN, "update solution_entries set author_id = $1", [ANA])).rejects.toThrow(/permission denied/);
        await expect(addEntry(BEN, project, ANA)).rejects.toThrow(/row-level security/);
        expect(await as(BEN, "update profiles set name = 'x' where id = $1 returning id", [ANA])).toHaveLength(0);
        expect(await as(BEN, "update offices set name = 'x' returning id")).toHaveLength(0);
    });

    it("keeps direct messages between the two people", async () => {
        expect(await as(ANA, "select * from direct_messages")).toHaveLength(1);
        expect(await as(BEN, "select * from direct_messages")).toHaveLength(1);
        expect(await as(CAM, "select * from direct_messages")).toHaveLength(0);
        await expect(as(CAM, "insert into direct_messages (sender_id, recipient_id, text) values ($1, $2, 'x')", [ANA, BEN]))
            .rejects.toThrow(/row-level security/);
        // Only the person who received a message can mark it as read.
        expect(await as(ANA, "update direct_messages set read_at = now() returning id")).toHaveLength(0);
        expect(await as(BEN, "update direct_messages set read_at = now() returning id")).toHaveLength(1);
        await expect(as(BEN, "update direct_messages set text = 'changed'")).rejects.toThrow(/permission denied/);
    });

    it("only lets admins invite, and refuses old or expired links", async () => {
        await expect(as(BEN, "select renew_office_invite()")).rejects.toThrow(/Only an office admin/);
        expect(await as(BEN, "select * from office_invites")).toHaveLength(0);

        const dan = uuid(4);
        await signUp(dan, "Dan");
        const first = await invite(ANA);
        const second = await invite(ANA);
        await expect(as(dan, "select join_office($1)", [first])).rejects.toThrow(/not valid or has expired/);
        await db.exec("update office_invites set expires_at = now() - interval '1 minute'");
        await expect(as(dan, "select join_office($1)", [second])).rejects.toThrow(/not valid or has expired/);
        await expect(as(ZOE, "select join_office($1)", [await invite(ANA)])).rejects.toThrow(/already belong/);
        await expect(as(null, "select join_office('x')")).rejects.toThrow(/permission denied/);
    });

    it("removes a person but keeps their answers and name", async () => {
        const link = await invite(ANA);
        await expect(as(BEN, "select remove_office_member($1)", [CAM])).rejects.toThrow(/Only an office admin/);
        await expect(as(ANA, "select remove_office_member($1)", [ANA])).rejects.toThrow(/cannot remove yourself/);
        await as(ANA, "select remove_office_member($1)", [BEN]);

        for (const { name } of await tables()) {
            const left = name === "profiles" ? 1 : 0; // only their own profile
            expect(await as(BEN, `select * from ${name}`), name).toHaveLength(left);
        }
        await expect(addEntry(BEN, project)).rejects.toThrow(/row-level security/);
        await expect(as(BEN, "select join_office($1)", [link])).rejects.toThrow(/not valid or has expired/);

        expect(await as(CAM, "select p.name from solution_entries e join profiles p on p.id = e.author_id"))
            .toEqual([{ name: "Ben" }]);
        expect(await as(CAM, "select * from project_members")).toHaveLength(0);
        // A bug assigned to someone who left can still be moved along.
        expect(await as(CAM, "update bug_reports set status = 'resolved' returning assignee_id")).toEqual([{ assignee_id: BEN }]);

        await as(BEN, "select join_office($1)", [await invite(ANA)]);
        expect(await as(BEN, "select * from solution_entries")).toHaveLength(1);
    });

    it("updates the last-updated time when a bug changes", async () => {
        await db.exec("alter table bug_reports disable trigger all; update bug_reports set updated_at = '2020-01-01'; alter table bug_reports enable trigger all");
        await as(BEN, "update bug_reports set status = 'in-review'");
        expect(await as(BEN, "select updated_at > '2020-01-02' as fresh from bug_reports")).toEqual([{ fresh: true }]);
    });
});

describe("upgrading a database from before offices", () => {
    beforeEach(async () => {
        db = new PGlite();
        await db.exec(SUPABASE);
        await db.exec(migrations[0]);
        // The older setup: is_admin on profiles, its own sign-up trigger, a rule
        // that lets everyone read, and a function that deletes any user.
        await db.exec(`
            alter table profiles add column is_admin boolean not null default false;
            create function handle_new_user() returns trigger language plpgsql security definer as $$
                begin insert into public.profiles (id, name, email) values (new.id, 'From old trigger', new.email); return new; end $$;
            create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
            alter table projects enable row level security;
            create policy "Everyone can read" on projects for select using (true);
            create function delete_user(user_id uuid) returns void language sql security definer as $$ delete from auth.users where id = user_id $$;
        `);
        await signUp(ANA, "Ana"); await signUp(BEN, "Ben");
        await db.query("update profiles set is_admin = true where id = $1", [BEN]);
        await db.exec(`insert into projects (name) values ('Old project')`);
        await db.query("insert into solution_entries (project_id, author_id, title, module, explanation) select id, $1, 't', 'm', 'e' from projects", [ANA]);
    });
    afterEach(() => db.close());

    it("moves everything into one office and closes the old gaps", async () => {
        await db.exec(migrations[1]); await db.exec(migrations[2]);

        expect(await as(ANA, "select name from offices")).toEqual([{ name: "My Office" }]);
        expect(await as(ANA, "select user_id, is_admin from office_members order by user_id"))
            .toEqual([{ user_id: ANA, is_admin: false }, { user_id: BEN, is_admin: true }]);
        expect(await as(ANA, "select * from solution_entries")).toHaveLength(1);

        await signUp(ZOE, "Zoe"); // the old trigger still runs first
        await as(ZOE, "select create_office('Office Two')");
        expect(await as(ZOE, "select * from projects")).toHaveLength(0);
        await expect(as(ZOE, "select delete_user($1)", [ANA])).rejects.toThrow(/permission denied/);
        await expect(as(ANA, "update profiles set is_admin = true")).rejects.toThrow(/permission denied/);
    });

    it("makes the oldest account admin when there was none", async () => {
        await db.exec("update profiles set is_admin = false, created_at = now()");
        await db.query("update profiles set created_at = now() - interval '1 year' where id = $1", [ANA]);
        await db.exec(migrations[1]); await db.exec(migrations[2]);
        expect(await as(ANA, "select user_id from office_members where is_admin")).toEqual([{ user_id: ANA }]);
    });
});
