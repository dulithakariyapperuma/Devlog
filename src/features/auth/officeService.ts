/**
 * officeService.ts
 * The office a person belongs to: creating, joining, inviting and removing.
 * The database checks every rule here again (see supabase/migrations).
 */
import { supabase } from "@/lib/supabase";
import type { TeamMember } from "@/data/mockData";
import { rowToMember } from "@/features/auth/authService";

export interface Invite {
    code: string;
    expiresAt: Date;
}

export async function createOffice(name: string): Promise<void> {
    const { error } = await supabase.rpc("create_office", { office_name: name });
    if (error) throw error;
}

export async function joinOffice(code: string): Promise<void> {
    const { error } = await supabase.rpc("join_office", { invite_code: code });
    if (error) throw error;
}

export async function renameOffice(officeId: string, name: string): Promise<void> {
    const { error } = await supabase.from("offices").update({ name }).eq("id", officeId);
    if (error) throw error;
}

/** Everyone who is or was in the office. People who left have hasLeft set. */
export async function getOfficePeople(): Promise<TeamMember[]> {
    const { data, error } = await supabase
        .from("office_members")
        .select("is_admin, removed_at, profiles(*)");
    if (error) throw error;
    return data
        .map((row) => ({
            ...rowToMember(row.profiles, row.is_admin),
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

/** Takes away access. Everything the person wrote stays. */
export async function removeMember(userId: string): Promise<void> {
    const { error } = await supabase.rpc("remove_office_member", { member_id: userId });
    if (error) throw error;
}
