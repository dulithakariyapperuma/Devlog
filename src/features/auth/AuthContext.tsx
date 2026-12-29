import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    useMemo,
    useRef,
    type ReactNode,
} from "react";
import { teamMembers as initialMembers, type Office, type TeamMember } from "@/data/mockData";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { clearInvite } from "@/lib/invite";
import { signIn, signUp, signOut, getAccount, updateProfile } from "@/features/auth/authService";
import * as offices from "@/features/auth/officeService";

const DEMO_OFFICE: Office = { id: "demo", name: "Demo Office" };

interface AuthContextValue {
    currentUser: TeamMember | null;
    /** null while the person has not created or joined an office yet. */
    office: Office | null;
    /** People in the office now. */
    allMembers: TeamMember[];
    /** Everyone who was ever in the office. Use this to show who wrote something. */
    everyone: TeamMember[];
    isLoading: boolean;
    /** Set when the account could not be loaded, for example with no connection. */
    loadError: string | null;
    login: (email: string, password: string) => Promise<{ success: boolean; error: string | null }>;
    register: (email: string, password: string, name: string) => Promise<{ success: boolean; error: string | null }>;
    logout: () => Promise<void>;
    updateCurrentUser: (patch: Partial<Pick<TeamMember, "name" | "role" | "status">>) => Promise<void>;
    createOffice: (name: string) => Promise<void>;
    joinOffice: (code: string) => Promise<void>;
    renameOffice: (name: string) => Promise<void>;
    refreshMembers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [currentUser, setCurrentUser] = useState<TeamMember | null>(null);
    const [office, setOffice] = useState<Office | null>(isSupabaseConfigured ? null : DEMO_OFFICE);
    const [everyone, setEveryone] = useState<TeamMember[]>(isSupabaseConfigured ? [] : initialMembers);
    const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
    const [loadError, setLoadError] = useState<string | null>(null);
    const signedInId = useRef<string | null>(null);

    const allMembers = useMemo(() => everyone.filter((m) => !m.hasLeft), [everyone]);

    const loadAccount = useCallback(async () => {
        try {
            const account = await getAccount();
            const people = account?.office ? await offices.getOfficePeople() : [];
            signedInId.current = account?.user.id ?? null;
            setCurrentUser(account?.user ?? null);
            setOffice(account?.office ?? null);
            setEveryone(people);
            setLoadError(null);
        } catch (error) {
            setLoadError((error as Error).message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // ── Bootstrap ────────────────────────────────────────────────
    useEffect(() => {
        if (!isSupabaseConfigured) return;
        loadAccount();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === "SIGNED_OUT") {
                signedInId.current = null;
                setCurrentUser(null);
                setOffice(null);
                setEveryone([]);
            } else if (event === "SIGNED_IN" && session?.user.id !== signedInId.current) {
                // Supabase also sends SIGNED_IN each time the tab is reopened, so only
                // load for a new person. It must wait for this callback to finish:
                // calling Supabase from inside it can lock up sign-in.
                setTimeout(loadAccount, 0);
            }
        });
        return () => subscription.unsubscribe();
    }, [loadAccount]);

    const refreshMembers = useCallback(async () => {
        if (isSupabaseConfigured) setEveryone(await offices.getOfficePeople());
    }, []);

    // ── Login ─────────────────────────────────────────────────────
    const login = useCallback(async (email: string, password: string) => {
        if (!isSupabaseConfigured) {
            const user = initialMembers.find(
                (m) => m.email.toLowerCase() === email.toLowerCase() && m.password === password
            );
            if (!user) return { success: false, error: "Invalid email or password." };
            const loggedIn = { ...user, status: "online" as const };
            setCurrentUser(loggedIn);
            setEveryone((prev) => prev.map((m) => (m.id === user.id ? loggedIn : m)));
            return { success: true, error: null };
        }

        const error = await signIn(email, password);
        if (!error) await loadAccount();
        return { success: !error, error };
    }, [loadAccount]);

    // ── Register ──────────────────────────────────────────────────
    const register = useCallback(async (email: string, password: string, name: string) => {
        if (!isSupabaseConfigured) {
            return { success: false, error: "Registration requires Supabase to be configured." };
        }

        const error = await signUp(email, password, name);
        if (!error) await loadAccount();
        return { success: !error, error };
    }, [loadAccount]);

    // ── Logout ────────────────────────────────────────────────────
    const logout = useCallback(async () => {
        if (isSupabaseConfigured) {
            await signOut(); // the SIGNED_OUT event clears the rest
            return;
        }
        if (currentUser) {
            setEveryone((prev) =>
                prev.map((m) => (m.id === currentUser.id ? { ...m, status: "offline" as const } : m))
            );
        }
        setCurrentUser(null);
    }, [currentUser]);

    // ── Update profile ────────────────────────────────────────────
    const updateCurrentUser = useCallback(
        async (patch: Partial<Pick<TeamMember, "name" | "role" | "status">>) => {
            if (!currentUser) return;
            if (isSupabaseConfigured) await updateProfile(currentUser.id, patch);
            const updated = { ...currentUser, ...patch };
            setCurrentUser(updated);
            setEveryone((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        },
        [currentUser]
    );

    // ── Office ────────────────────────────────────────────────────
    const createOffice = useCallback(async (name: string) => {
        await offices.createOffice(name);
        clearInvite();
        await loadAccount();
    }, [loadAccount]);

    const joinOffice = useCallback(async (code: string) => {
        await offices.joinOffice(code);
        clearInvite();
        await loadAccount();
    }, [loadAccount]);

    const renameOffice = useCallback(async (name: string) => {
        if (!office) return;
        if (isSupabaseConfigured) await offices.renameOffice(office.id, name);
        setOffice({ ...office, name });
    }, [office]);

    return (
        <AuthContext.Provider
            value={{
                currentUser, office, allMembers, everyone, isLoading, loadError,
                login, register, logout, updateCurrentUser,
                createOffice, joinOffice, renameOffice, refreshMembers,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
    return ctx;
}
