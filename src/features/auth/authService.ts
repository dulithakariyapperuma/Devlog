/**
 * authService.ts
 * Signing in, passwords, two-step sign-in and profiles, all through Supabase Auth.
 * Everything here throws when it doesn't work. Show messageOf(error) to the person.
 */
import { changed } from "@/lib/db";
import { inviteLink, pendingInvite } from "@/lib/invite";
import { separateClient, supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Office, TeamMember } from "@/data/mockData";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

/** The shortest password DevLog accepts. */
export const PASSWORD_LENGTH = 8;

export interface Account {
    user: TeamMember;
    /** null until the person creates or joins an office. */
    office: Office | null;
    /** True when this person turned on two-step sign-in. */
    hasTwoStep: boolean;
    /** True when they still have to type the code. Nothing else is known until then. */
    needsCode: boolean;
}

export type Profile = Pick<TeamMember, "name" | "role">;

export function rowToMember(row: ProfileRow, isAdmin: boolean): TeamMember {
    return { id: row.id, name: row.name, avatar: row.avatar, role: row.role, email: row.email, password: "", isAdmin };
}

export function initials(name: string, email = ""): string {
    return name.trim().split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 2) ||
        email.slice(0, 2).toUpperCase();
}

// ── Signing in and out ───────────────────────────────────────────────────────

export async function signIn(email: string, password: string): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
}

/** Where links in emails lead. An invite goes with it, so it also works on another device. */
const linkTarget = () => (pendingInvite() ? inviteLink(pendingInvite()) : window.location.origin);

/** Answers "confirm" when the person first has to open the link in an email. */
export async function signUp(email: string, password: string, name: string): Promise<"ready" | "confirm"> {
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, avatar: initials(name, email) }, emailRedirectTo: linkTarget() },
    });
    if (error) throw error;
    if (data.session) return "ready";
    // Supabase sends no email, and no error, when this email already has an account.
    if (data.user?.identities?.length === 0) throw { code: "user_already_exists" };
    return "confirm";
}

export async function resendConfirmation(email: string): Promise<void> {
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: linkTarget() } });
    if (error) throw error;
}

export async function signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut({ scope: "local" }); // only this browser
    if (error) throw error;
}

/** The signed-in person and their office, or null when nobody is signed in. */
export async function getAccount(): Promise<Account | null> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) return null;

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError && userError.status !== 401 && userError.status !== 403 && userError.name !== "AuthSessionMissingError") throw userError;
    if (!user) {
        // The account was deleted, or this browser was signed out from somewhere else.
        await signOut();
        return null;
    }

    const email = user.email ?? "";
    const name = (user.user_metadata.name as string | undefined) || email.split("@")[0];
    const guess: TeamMember = { id: user.id, name, avatar: initials(name, email), role: "Member", email, password: "" };

    const hasTwoStep = (user.factors ?? []).some((f) => f.status === "verified");
    const { data: level, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError) throw levelError;
    if (hasTwoStep && level.currentLevel !== "aal2") return { user: guess, office: null, hasTwoStep, needsCode: true };

    const [profile, membership] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("office_members").select("is_admin, offices(id, name)").eq("user_id", user.id).is("removed_at", null).maybeSingle(),
    ]);
    if (profile.error) throw profile.error;
    if (membership.error) throw membership.error;
    return {
        // Logins made before profiles existed get theirs when they create or join an office.
        user: profile.data ? rowToMember(profile.data, membership.data?.is_admin ?? false) : guess,
        office: membership.data?.offices ?? null,
        hasTwoStep,
        needsCode: false,
    };
}

export const updateProfile = (userId: string, { name, role }: Profile): Promise<void> =>
    changed(supabase.from("profiles").update({ name, role, avatar: initials(name) }, { count: "exact" }).eq("id", userId));

// ── Passwords ────────────────────────────────────────────────────────────────

export async function sendPasswordReset(email: string): Promise<void> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
}

/** Saves a new password and signs this person out everywhere else. */
export async function setPassword(password: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    await supabase.auth.signOut({ scope: "others" });
}

/** Checks the current password without touching the session of this browser. */
export async function checkPassword(email: string, password: string): Promise<void> {
    const once = separateClient();
    const { error } = await once.auth.signInWithPassword({ email, password });
    if (error) throw error.code === "invalid_credentials" ? new Error("Your current password is not right.") : error;
    await once.auth.signOut({ scope: "local" });
}

// ── Two-step sign-in ─────────────────────────────────────────────────────────

/** A phone or app that makes the codes. */
export interface Device {
    id: string;
    name: string;
    addedAt: Date;
}

export interface NewDevice {
    id: string;
    /** A picture for the phone's camera. */
    qrCode: string;
    /** The same as text, to type by hand. */
    secret: string;
}

const isConfirmed = (factor: { status: string }) => factor.status === "verified";

export async function getDevices(): Promise<Device[]> {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    return data.all.filter(isConfirmed).map((f) => ({ id: f.id, name: f.friendly_name || "Phone", addedAt: new Date(f.created_at) }));
}

export async function startDevice(name: string): Promise<NewDevice> {
    // Forget earlier tries that were never finished, or their names stay taken.
    const { data: known, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    for (const factor of known.all.filter((f) => !isConfirmed(f))) await supabase.auth.mfa.unenroll({ factorId: factor.id });

    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: name, issuer: "DevLog" });
    if (error) throw error;
    return { id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Checks a code. The first right one also finishes adding a new device. */
export async function checkCode(deviceId: string, code: string): Promise<void> {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: deviceId, code });
    if (error) throw error;
}

/** Signs in with a code from any of this person's devices. */
export async function signInWithCode(code: string): Promise<void> {
    let problem: unknown = new Error("There is no device for this account. Please sign in again.");
    for (const device of await getDevices()) {
        try {
            return await checkCode(device.id, code);
        } catch (error) {
            problem = error;
        }
    }
    throw problem;
}

export async function removeDevice(id: string): Promise<void> {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
    if (error) throw error;
    await supabase.auth.refreshSession(); // the session still says a code was used
}
