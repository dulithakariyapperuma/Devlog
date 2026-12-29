import { useState, type FormEvent, type ReactNode } from "react";
import { MailCheck } from "lucide-react";
import Notice from "@/components/Notice";
import PasswordInput from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { teamMembers } from "@/data/mockData";
import { useFormAction } from "@/hooks/use-form-action";
import { usePageTitle } from "@/hooks/use-page-title";
import { linkErrorCode } from "@/lib/authLink";
import { messageOf } from "@/lib/errors";
import { pendingInvite } from "@/lib/invite";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "./AuthContext";
import AuthFrame from "./AuthFrame";
import NewPasswordFields, { passwordProblem } from "./NewPasswordFields";
import { resendConfirmation, sendPasswordReset } from "./authService";

/** "confirm" and "reset" say that an email is on its way. */
type Mode = "login" | "signup" | "forgot" | "confirm" | "reset";

const TITLES: Record<Mode, [string, string]> = {
    login: ["Welcome back", "Sign in to your office."],
    signup: ["Create your account", "Next, you'll create your office or join one."],
    forgot: ["Forgot your password?", "We'll email you a link to choose a new one."],
    confirm: ["Check your email", "Open the link in it to finish. It can take a minute to arrive."],
    reset: ["Check your email", "If this email has an account, a link to choose a new password is on its way."],
};

const DEMO_PEOPLE: [string, string][] = [["1", "Office admin"], ["2", "Project lead"], ["4", "Team member"]];

const linkButton = "text-primary hover:underline underline-offset-2 font-medium";

export default function LoginPage() {
    const { login, register } = useAuth();
    const invited = pendingInvite() !== "";
    const [mode, setMode] = useState<Mode>(invited && isSupabaseConfigured ? "signup" : "login");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [repeated, setRepeated] = useState("");
    const [notConfirmed, setNotConfirmed] = useState(false);
    const [sentAgain, setSentAgain] = useState(false);
    const { busy, error, setError, run } = useFormAction();
    const [showLinkError, setShowLinkError] = useState(linkErrorCode !== null);

    const [title, text] = TITLES[mode];
    usePageTitle(mode === "signup" ? "Create your account" : "Sign in");

    const go = (next: Mode) => {
        setMode(next); setError(""); setPassword(""); setRepeated(""); setNotConfirmed(false); setSentAgain(false); setShowLinkError(false);
    };
    const address = email.trim();

    const submit = (action: () => Promise<unknown>) => (e: FormEvent) => {
        e.preventDefault();
        setShowLinkError(false);
        run(action);
    };

    const signIn = submit(async () => {
        setNotConfirmed(false);
        try {
            await login(address, password);
        } catch (e) {
            setNotConfirmed((e as { code?: string }).code === "email_not_confirmed");
            throw e;
        }
    });
    const signUp = submit(async () => {
        const problem = !name.trim() ? "Please enter your name." : passwordProblem(password, repeated);
        if (problem) throw new Error(problem);
        if ((await register(address, password, name.trim())) === "confirm") go("confirm");
    });
    const askForLink = submit(async () => {
        await sendPasswordReset(address);
        go("reset");
    });
    const sendAgain = () => run(async () => {
        await (mode === "reset" ? sendPasswordReset(address) : resendConfirmation(address));
        setSentAgain(true);
    });

    const emailField = (
        <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required autoComplete="username" />
        </div>
    );
    const submitButton = (label: string, busyLabel: string): ReactNode => (
        <Button type="submit" className="w-full" disabled={busy}>{busy ? busyLabel : label}</Button>
    );

    return (
        <AuthFrame>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-muted-foreground text-sm mt-1 mb-6">
                {invited && mode === "signup" ? "You've been invited to an office. Create your account to join it."
                    : invited && mode === "login" ? "You've been invited to an office. Sign in to join it." : text}
            </p>

            {showLinkError && <Notice kind="error" className="mb-5">{messageOf({ code: linkErrorCode === "access_denied" ? "otp_expired" : linkErrorCode, message: "This link didn't work. Please ask for a new one." })}</Notice>}
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}
            {sentAgain && !error && <Notice kind="success" className="mb-5">We sent it again.</Notice>}

            {mode === "login" && (
                <form onSubmit={signIn} className="space-y-4">
                    {emailField}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="password">Password</Label>
                            {isSupabaseConfigured && <button type="button" onClick={() => go("forgot")} className={`text-xs ${linkButton}`}>Forgot password?</button>}
                        </div>
                        <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
                    </div>
                    {submitButton("Sign in", "Signing in…")}
                    {notConfirmed && <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={sendAgain}>Send me the email again</Button>}
                </form>
            )}

            {mode === "signup" && (
                <form onSubmit={signUp} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Your name</Label>
                        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maya Perera" required autoComplete="name" maxLength={80} />
                    </div>
                    {emailField}
                    <NewPasswordFields password={password} repeated={repeated} onPassword={setPassword} onRepeated={setRepeated} />
                    {submitButton("Create account", "Creating your account…")}
                </form>
            )}

            {mode === "forgot" && (
                <form onSubmit={askForLink} className="space-y-4">
                    {emailField}
                    {submitButton("Send the link", "Sending…")}
                </form>
            )}

            {(mode === "confirm" || mode === "reset") && (
                <div className="space-y-4">
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4">
                        <MailCheck className="h-5 w-5 shrink-0 text-primary" />
                        <p className="min-w-0 text-sm text-foreground">Sent to <span className="font-semibold break-all">{address}</span></p>
                    </div>
                    <p className="text-sm text-muted-foreground">Nothing there? Look in your spam folder, or send it again.</p>
                    <Button variant="outline" className="w-full" disabled={busy} onClick={sendAgain}>{busy ? "Sending…" : "Send it again"}</Button>
                </div>
            )}

            {isSupabaseConfigured ? (
                <p className="text-sm text-muted-foreground text-center mt-6">
                    {mode === "login"
                        ? <>New here? <button onClick={() => go("signup")} className={linkButton}>Create an account</button></>
                        : <button onClick={() => go("login")} className={linkButton}>{mode === "signup" ? "I already have an account" : "Back to sign in"}</button>}
                </p>
            ) : (
                <section className="mt-8 rounded-xl border border-border bg-card/60 p-4" aria-label="Demo">
                    <p className="text-sm font-semibold text-foreground">This is a demo</p>
                    <p className="text-xs text-muted-foreground mt-1 mb-3">Look around as one of these people. Nothing is saved.</p>
                    <div className="grid gap-2">
                        {DEMO_PEOPLE.map(([id, what]) => {
                            const person = teamMembers.find((m) => m.id === id)!;
                            return (
                                <Button key={id} variant="outline" className="justify-between gap-3" disabled={busy} onClick={() => run(() => login(person.email, person.password))}>
                                    <span className="truncate">{person.name}</span> <span className="text-xs font-normal text-muted-foreground shrink-0">{what}</span>
                                </Button>
                            );
                        })}
                    </div>
                </section>
            )}
        </AuthFrame>
    );
}
