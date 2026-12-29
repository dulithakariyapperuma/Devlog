/**
 * loginService.ts
 * Saved logins. Usernames, passwords and notes stay encrypted in the database.
 * The only way to read them is openLogin, which the database writes down.
 */
import { done, loadAll } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Login, LoginSecret } from "@/data/mockData";

export interface LoginEvent {
    id: string;
    action: Database["public"]["Tables"]["login_history"]["Row"]["action"];
    personId?: string;
    /** The person who was given access, or lost it. */
    aboutId?: string;
    at: Date;
}

/** A login someone has seen and whose password is still the same. */
export interface KnownLogin {
    id: string;
    projectId: string;
    name: string;
    projectName: string;
}

export async function getLogins(): Promise<Login[]> {
    const rows = await loadAll((from, to) => supabase
        .from("logins")
        .select("id, project_id, name, url, kind, for_everyone, password_changed_at, change_by, change_reason, created_by_id, created_at, login_access(person_id)")
        .order("name").order("id").range(from, to));
    return rows.map((row) => ({
        id: row.id,
        projectId: row.project_id,
        name: row.name,
        url: row.url,
        kind: row.kind,
        forEveryone: row.for_everyone,
        personIds: row.login_access.map((a) => a.person_id),
        changeBy: row.change_by ?? undefined,
        changeReason: row.change_reason,
        passwordChangedAt: new Date(row.password_changed_at),
        createdById: row.created_by_id ?? undefined,
        createdAt: new Date(row.created_at),
    }));
}

/** Adds the login, or changes it if it exists. Who can open it counts only for a new one. */
export const saveLogin = (login: Login, secret: LoginSecret): Promise<void> =>
    done(supabase.rpc("save_login", {
        login: login.id,
        project: login.projectId,
        login_name: login.name,
        login_url: login.url,
        login_kind: login.kind,
        reminder: login.changeBy ?? null,
        secret: { username: secret.username, password: secret.password, notes: secret.notes },
        everyone: login.forEveryone,
        people: login.personIds,
    }));

export const setLoginPeople = (id: string, everyone: boolean, people: string[]): Promise<void> =>
    done(supabase.rpc("set_login_people", { login: id, everyone, people }));

export async function openLogin(id: string): Promise<LoginSecret> {
    const { data, error } = await supabase.rpc("open_login", { login: id });
    if (error) throw error;
    return { username: "", password: "", notes: "", ...(data as Partial<LoginSecret>) };
}

export const deleteLogin = (id: string): Promise<void> => done(supabase.rpc("delete_login", { login: id }));
export const askForLogin = (id: string): Promise<void> => done(supabase.rpc("ask_for_login", { login: id }));

/** What happened with a login lately, newest first. */
export async function getLoginHistory(id: string): Promise<LoginEvent[]> {
    const { data, error } = await supabase
        .from("login_history")
        .select("id, action, person_id, about_id, created_at")
        .eq("login_id", id)
        .order("created_at", { ascending: false })
        .limit(100);
    if (error) throw error;
    return data.map((row) => ({
        id: row.id,
        action: row.action,
        personId: row.person_id ?? undefined,
        aboutId: row.about_id ?? undefined,
        at: new Date(row.created_at),
    }));
}

/** For office admins, before someone leaves. */
export async function getKnownLogins(personId: string): Promise<KnownLogin[]> {
    const { data, error } = await supabase.rpc("logins_known_by", { person: personId });
    if (error) throw error;
    return data.map((row) => ({ id: row.login_id, projectId: row.project_id, name: row.login_name, projectName: row.project_name }));
}
