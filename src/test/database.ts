// Runs the real migrations in an in-process Postgres, so the access rules can be
// tested without a Supabase project or a network.
import { PGlite } from "@electric-sql/pglite";

const files = import.meta.glob<string>("../../supabase/migrations/*.sql", {
    query: "?raw", import: "default", eager: true,
});
export const migrations = Object.keys(files).sort().map((path) => files[path]);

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
    create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('aal', coalesce(nullif(current_setting('request.jwt.claim.aal', true), ''), 'aal1')) $$;
    create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);

    -- Stands in for Supabase Vault. It keeps the same functions but encrypts nothing.
    create schema vault;
    create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text, name text, description text);
    create view vault.decrypted_secrets as select id, secret as decrypted_secret from vault.secrets;
    -- The real create_secret writes its text to the database's log unencrypted.
    create function vault.create_secret(new_secret text, new_name text default null, new_description text default '')
        returns uuid language plpgsql as $$
        declare
            new_id uuid;
        begin
            if new_secret <> '{}' then raise exception 'Save the secret with update_secret'; end if;
            insert into vault.secrets (secret, name, description) values (new_secret, new_name, new_description) returning id into new_id;
            return new_id;
        end $$;
    create function vault.update_secret(secret_id uuid, new_secret text) returns void language sql as
        $$ update vault.secrets set secret = new_secret where id = secret_id $$;
    create publication supabase_realtime;
`;

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const ANA = uuid(1), BEN = uuid(2), CAM = uuid(3), ZOE = uuid(9);

type Row = Record<string, unknown>;

export let db: PGlite;

/** Starts an empty Supabase-like database and runs the first few migrations (all by default). */
export async function startDatabase(count = migrations.length): Promise<void> {
    db = new PGlite();
    await db.exec(SUPABASE);
    for (const sql of migrations.slice(0, count)) await db.exec(sql);
}

/** Run one statement the way the API would: as this signed-in user. */
export function as(user: string | null, sql: string, params: unknown[] = [], aal = "aal1"): Promise<Row[]> {
    return db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.aal', $2, true)", [user ?? "", aal]);
        await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
        return (await tx.query<Row>(sql, params)).rows;
    });
}

/** The same, for someone who also typed the code from their phone. */
export const asWithCode = (user: string, sql: string, params: unknown[] = []) => as(user, sql, params, "aal2");

export const signUp = (id: string, name: string) =>
    db.query("insert into auth.users values ($1, $2, $3)", [
        id, `${name.toLowerCase()}@example.com`, JSON.stringify({ name, avatar: name.slice(0, 2).toUpperCase() }),
    ]);

export const invite = async (admin: string) =>
    (await as(admin, "select code from renew_office_invite()"))[0].code as string;

export async function saveProject(
    user: string, id: string, { name = "Payroll", leads = [] as string[], people = [] as string[] } = {}
): Promise<string> {
    await as(user, "select save_project($1, $2, 'Harbour Foods', '', 'active', '2026-01-01', null, $3, $4)",
        [id, name, leads, people]);
    return id;
}

/** Office one: Ana (admin), Ben, Cam. Office two: Zoe (admin). */
export async function fillOffices(): Promise<void> {
    await db.exec("truncate auth.users, auth.mfa_factors, offices, vault.secrets cascade");
    for (const [id, name] of [[ANA, "Ana"], [BEN, "Ben"], [CAM, "Cam"], [ZOE, "Zoe"]]) await signUp(id, name);
    await as(ANA, "select create_office('Office One')");
    await as(ZOE, "select create_office('Office Two')");
    const code = await invite(ANA);
    await as(BEN, "select join_office($1)", [code]);
    await as(CAM, "select join_office($1)", [code]);
}
