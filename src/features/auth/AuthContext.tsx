import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { demoOnline, teamMembers as demoMembers, type Office, type TeamMember } from "@/data/mockData";
import { cameToResetPassword, tidyAddress } from "@/lib/authLink";
import { messageOf } from "@/lib/errors";
import { clearInvite } from "@/lib/invite";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import * as auth from "./authService";
import * as offices from "./officeService";

const DEMO_OFFICE: Office = { id: "demo", name: "Demo Office" };
const NOBODY: State = { currentUser: null, office: null, everyone: [], hasTwoStep: false, needsCode: false };
const DEMO: State = { ...NOBODY, office: DEMO_OFFICE, everyone: demoMembers, hasTwoStep: true };

interface State {
    currentUser: TeamMember | null;
    /** null while the person has not created or joined an office yet. */
    office: Office | null;
    /** Everyone who was ever in the office. Use this to show who wrote something. */
    everyone: TeamMember[];
    /** This person turned on two-step sign-in. */
    hasTwoStep: boolean;
    /** They signed in with a password and still have to type their code. */
    needsCode: boolean;
}

function useAuthState() {
    const [state, setState] = useState<State>(isSupabaseConfigured ? NOBODY : DEMO);
    const [online, setOnline] = useState<string[]>(isSupabaseConfigured ? [] : demoOnline);
    const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
    /** Set when the account could not be loaded, for example with no connection. */
    const [loadError, setLoadError] = useState<string | null>(null);
    /** True after opening the "forgot password" link, until there is a new password. */
    const [mustSetPassword, setMustSetPassword] = useState(cameToResetPassword);
    const { currentUser, office, everyone } = state;
    const myId = currentUser?.id;

    // ── Loading ──────────────────────────────────────────────────────────────
    const latest = useRef(0);

    /** Loads the account again, for example after someone joined or left the office. */
    const refreshAccount = useCallback(async () => {
        if (!isSupabaseConfigured) return;
        const mine = ++latest.current;
        const account = await auth.getAccount();
        const people = account?.office ? await offices.getOfficePeople() : [];
        if (mine !== latest.current) return; // someone signed in or out in the meantime
        setState(account
            ? { currentUser: account.user, office: account.office, everyone: people, hasTwoStep: account.hasTwoStep, needsCode: account.needsCode }
            : NOBODY);
        setLoadError(null);
    }, []);

    const signedInId = useRef<string>();
    signedInId.current = myId;

    useEffect(() => {
        if (!isSupabaseConfigured) return;
        const firstLoad = () => refreshAccount().catch((e) => setLoadError(messageOf(e))).finally(() => { setIsLoading(false); tidyAddress(); });
        firstLoad();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === "SIGNED_OUT") {
                latest.current++;
                setState(NOBODY);
                setMustSetPassword(false);
            } else if ((event === "SIGNED_IN" && session?.user.id !== signedInId.current) || event === "MFA_CHALLENGE_VERIFIED") {
                // Supabase doesn't tell the live connection about the code by itself.
                // Without this it would show no changes until the next hourly renewal.
                if (event === "MFA_CHALLENGE_VERIFIED") supabase.realtime.setAuth(session.access_token);
                // Supabase also sends SIGNED_IN each time the tab is reopened, so only
                // load for a new person. It must wait for this callback to finish:
                // calling Supabase from inside it can lock up sign-in.
                setTimeout(firstLoad, 0);
            }
        });
        return () => subscription.unsubscribe();
    }, [refreshAccount]);

    // ── Live ─────────────────────────────────────────────────────────────────
    const officeId = office?.id;
    useEffect(() => {
        if (!isSupabaseConfigured || !officeId || !myId) return;
        let timer: ReturnType<typeof setTimeout>;
        const stopOffice = offices.subscribeToOffice(() => {
            clearTimeout(timer);
            timer = setTimeout(() => { refreshAccount().catch(() => { /* the next change tries again */ }); }, 400);
        });
        const stopOnline = offices.shareOnline(officeId, myId, setOnline);
        return () => { clearTimeout(timer); stopOffice(); stopOnline(); setOnline([]); };
    }, [officeId, myId, refreshAccount]);

    // ── Signing in and out ───────────────────────────────────────────────────
    const login = async (email: string, password: string) => {
        if (isSupabaseConfigured) {
            await auth.signIn(email, password);
            return refreshAccount();
        }
        const user = demoMembers.find((m) => m.email === email.toLowerCase() && m.password === password);
        if (!user) throw new Error("The email or password is not right.");
        setState((s) => ({ ...s, currentUser: s.everyone.find((m) => m.id === user.id)! }));
        setOnline([...new Set([...demoOnline, user.id])]);
    };

    /** Answers "confirm" when the person first has to open the link in an email. */
    const register = async (email: string, password: string, name: string) => {
        if (!isSupabaseConfigured) throw new Error("The demo has no real accounts. Sign in as one of the demo people instead.");
        const result = await auth.signUp(email, password, name);
        if (result === "ready") await refreshAccount();
        return result;
    };

    const enterCode = async (code: string) => {
        await auth.signInWithCode(code);
        await refreshAccount();
    };

    /** Saves the new password after "forgot password". */
    const resetPassword = async (password: string) => {
        await auth.setPassword(password);
        setMustSetPassword(false);
    };

    const logout = async () => {
        if (isSupabaseConfigured) await auth.signOut(); // the SIGNED_OUT event clears the rest
        else setState((s) => ({ ...s, currentUser: null }));
    };

    // ── Profile and office ───────────────────────────────────────────────────
    const updateCurrentUser = async (profile: auth.Profile) => {
        if (!currentUser) return;
        if (isSupabaseConfigured) await auth.updateProfile(currentUser.id, profile);
        const updated = { ...currentUser, ...profile, avatar: auth.initials(profile.name) };
        setState((s) => ({ ...s, currentUser: updated, everyone: s.everyone.map((m) => (m.id === updated.id ? updated : m)) }));
    };

    const createOffice = async (name: string) => {
        await offices.createOffice(name);
        clearInvite();
        await refreshAccount();
    };

    const joinOffice = async (code: string) => {
        await offices.joinOffice(code);
        clearInvite();
        await refreshAccount();
    };

    const renameOffice = async (name: string) => {
        if (!office) return;
        if (isSupabaseConfigured) await offices.renameOffice(office.id, name);
        setState((s) => ({ ...s, office: { ...office, name } }));
    };

    const leaveOffice = async () => {
        if (!isSupabaseConfigured) throw new Error("You can't leave the demo office.");
        await offices.leaveOffice();
        await refreshAccount();
    };

    const setAdmin = async (personId: string, isAdmin: boolean) => {
        if (isSupabaseConfigured) {
            await offices.setAdmin(personId, isAdmin);
            return refreshAccount();
        }
        setState((s) => ({ ...s, everyone: s.everyone.map((m) => (m.id === personId ? { ...m, isAdmin } : m)) }));
    };

    const removeMember = async (personId: string, handOverTo?: string) => {
        if (isSupabaseConfigured) {
            await offices.removeMember(personId, handOverTo);
            return refreshAccount();
        }
        setState((s) => ({ ...s, everyone: s.everyone.map((m) => (m.id === personId ? { ...m, hasLeft: true, isAdmin: false } : m)) }));
    };

    /** People in the office now. */
    const allMembers = useMemo(() => everyone.filter((m) => !m.hasLeft), [everyone]);

    return {
        ...state, allMembers, online, isLoading, loadError, mustSetPassword,
        login, register, enterCode, resetPassword, logout, updateCurrentUser, refreshAccount,
        createOffice, joinOffice, renameOffice, leaveOffice, setAdmin, removeMember,
    };
}

type Auth = ReturnType<typeof useAuthState>;
const AuthContext = createContext<Auth | null>(null);

/** Who is signed in, their office and the people in it. */
export function AuthProvider({ children }: { children: ReactNode }) {
    return <AuthContext.Provider value={useAuthState()}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
    return ctx;
}
