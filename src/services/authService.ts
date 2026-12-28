/**
 * authService.ts
 * Wraps Supabase Auth + profile management.
 */
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Office, TeamMember } from "@/data/mockData";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export interface Account {
    user: TeamMember;
    /** null until the person creates or joins an office. */
    office: Office | null;
}

export function rowToMember(row: ProfileRow, isAdmin: boolean): TeamMember {
    return {
        id: row.id,
        name: row.name,
        avatar: row.avatar,
        status: row.status,
        role: row.role,
        email: row.email,
        password: "",
        isAdmin,
    };
}

function initials(name: string, email: string): string {
    return name.trim().split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 2) ||
        email.slice(0, 2).toUpperCase();
}

// ── Auth ─────────────────────────────────────────────────────────────────────
// Each returns a message to show the person, or null when it worked.

export async function signIn(email: string, password: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    await supabase.from("profiles").update({ status: "online" }).eq("id", data.user.id);
    return null;
}

export async function signUp(email: string, password: string, name: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, avatar: initials(name, email) } },
    });
    if (error) return error.message;
    if (!data.session) return "Almost done! We sent you an email. Open the link in it, then sign in here.";
    await supabase.from("profiles").update({ status: "online" }).eq("id", data.user.id);
    return null;
}

export async function signOut(): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
        await supabase.from("profiles").update({ status: "offline" }).eq("id", session.user.id);
    }
    await supabase.auth.signOut();
}

/** The signed-in person and their office, or null when nobody is signed in. */
export async function getAccount(): Promise<Account | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const [profile, membership] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("office_members").select("is_admin, offices(id, name)").eq("user_id", user.id).maybeSingle(),
    ]);
    if (profile.error) throw profile.error;
    if (membership.error) throw membership.error;

    const email = user.email ?? "";
    const name = (user.user_metadata.name as string | undefined) ?? email.split("@")[0];
    return {
        // Logins made before profiles existed get theirs when they create or join an office.
        user: profile.data
            ? rowToMember(profile.data, membership.data?.is_admin ?? false)
            : { id: user.id, name, avatar: initials(name, email), status: "online", role: "Member", email, password: "" },
        office: membership.data?.offices ?? null,
    };
}

export async function updateProfile(
    userId: string,
    patch: Partial<Pick<TeamMember, "name" | "role" | "status">>
): Promise<void> {
    const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
    if (error) throw error;
}
