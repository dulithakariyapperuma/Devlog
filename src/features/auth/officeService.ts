/**
 * officeService.ts
 * The office a person belongs to: creating, joining, inviting and removing.
 * The database checks every rule here again (see supabase/migrations).
 */
import { changed, done, loadAll } from "@/lib/db";
import { onLive } from "@/lib/live";
import { supabase } from "@/lib/supabase";
import type { TeamMember } from "@/data/mockData";
import { rowToMember } from "@/features/auth/authService";

export interface Invite {
    code: string;
    expiresAt: Date;
}

export const createOffice = (name: string): Promise<void> => done(supabase.rpc("create_office", { office_name: name }));
export const joinOffice = (code: string): Promise<void> => done(supabase.rpc("join_office", { invite_code: code }));

export const renameOffice = (officeId: string, name: string): Promise<void> =>
    changed(supabase.from("offices").update({ name }, { count: "exact" }).eq("id", officeId));

/** Everyone who is or was in the office. People who left have hasLeft set. */
export async function getOfficePeople(): Promise<TeamMember[]> {
    const rows = await loadAll((from, to) => supabase
        .from("office_members")
        .select("is_admin, removed_at, profiles(*)")
        .order("user_id").range(from, to));
    return rows
        .map((row) => ({
            ...rowToMember(row.profiles, row.is_admin && row.removed_at === null),
            hasLeft: row.removed_at !== null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

/** The current invite link, or null if there is none or it has expired. Admins only. */
export async function getInvite(): Promise<Invite | null> {
    const { data, error } = await supabase
        .from("office_invites")
        .select("code, expires_at")
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
    if (error) throw error;
    return data && { code: data.code, expiresAt: new Date(data.expires_at) };
}

/** Makes a new invite link. The previous one stops working. */
export async function renewInvite(): Promise<Invite> {
    const { data, error } = await supabase.rpc("renew_office_invite");
    if (error) throw error;
    return { code: data.code, expiresAt: new Date(data.expires_at) };
}

/**
 * Takes away access. Everything the person wrote stays, and their open tasks and
 * bugs go to the person you choose, or to nobody.
 */
export const removeMember = (userId: string, handOverTo?: string): Promise<void> =>
    done(supabase.rpc("remove_office_member", { member_id: userId, hand_over_to: handOverTo ?? null }));

/** The last person to leave also deletes the office. */
export const leaveOffice = (): Promise<void> => done(supabase.rpc("leave_office"));

export const setAdmin = (userId: string, isAdmin: boolean): Promise<void> =>
    done(supabase.rpc("set_office_admin", { member_id: userId, make_admin: isAdmin }));

/** For someone who lost their phone. Their password alone is enough again afterwards. */
export const resetTwoStep = (userId: string): Promise<void> => done(supabase.rpc("reset_two_step", { member_id: userId }));

// ── Live ─────────────────────────────────────────────────────────────────────

/** Calls back when someone joins, leaves or becomes an admin. Returns a function that stops it. */
export function subscribeToOffice(onChange: () => void): () => void {
    const channel = supabase.channel("office");
    for (const table of ["offices", "office_members"]) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange);
    }
    onLive(channel, onChange).subscribe();
    return () => { supabase.removeChannel(channel); };
}

/** Tells the office this person is here, and calls back with everyone who is. */
export function shareOnline(officeId: string, myId: string, onChange: (ids: string[]) => void): () => void {
    const channel = supabase.channel(`online:${officeId}`, { config: { presence: { key: myId } } });
    channel
        .on("presence", { event: "sync" }, () => onChange(Object.keys(channel.presenceState())))
        .subscribe((status) => { if (status === "SUBSCRIBED") channel.track({}); });
    return () => { supabase.removeChannel(channel); };
}
