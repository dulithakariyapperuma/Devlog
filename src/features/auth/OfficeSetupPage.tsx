import { useState } from "react";
import { Building2, KeyRound } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import Logo from "@/components/Logo";
import Notice from "@/components/Notice";
import { useFormAction } from "@/hooks/use-form-action";
import { usePageTitle } from "@/hooks/use-page-title";
import { codeFromInput, pendingInvite } from "@/lib/invite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Shown after sign-up, until the person creates an office or joins one. */
export default function OfficeSetupPage() {
    const { currentUser, createOffice, joinOffice, logout } = useAuth();
    const [invite, setInvite] = useState(pendingInvite);
    const [mode, setMode] = useState<"join" | "create">(invite ? "join" : "create");
    const [name, setName] = useState("");
    const { busy, error, setError, run } = useFormAction();
    usePageTitle("Your office");

    const joining = mode === "join";
    const value = joining ? invite : name;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        run(() => (joining ? joinOffice(codeFromInput(invite)) : createOffice(name.trim())));
    };

    const tab = (id: typeof mode, label: string, Icon: typeof Building2) => (
        <button
            type="button"
            aria-pressed={mode === id}
            onClick={() => { setMode(id); setError(""); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${mode === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
            <Icon className="h-3.5 w-3.5" /> {label}
        </button>
    );

    return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-background">
            <div className="w-full max-w-sm">
                <Logo className="mb-8 justify-center" />

                <h1 className="text-2xl font-bold text-foreground">
                    Welcome, {currentUser?.name.split(" ")[0]}
                </h1>
                <p className="text-muted-foreground text-sm mt-1 mb-6">
                    Each office has its own private space. Only people in your office can see what you share there.
                </p>

                <div className="flex rounded-xl bg-muted/60 p-1 mb-6 gap-1">
                    {tab("create", "New office", Building2)}
                    {tab("join", "Join with a link", KeyRound)}
                </div>

                {error && <Notice kind="error" className="mb-5">{error}</Notice>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="office-field">{joining ? "Invite link" : "Office name"}</Label>
                        <Input
                            id="office-field"
                            key={mode}
                            value={value}
                            onChange={(e) => (joining ? setInvite : setName)(e.target.value)}
                            placeholder={joining ? "Paste the link you were sent" : "e.g. Lakeside Accounting"}
                            maxLength={joining ? undefined : 80}
                            autoFocus
                            required
                        />
                        <p className="text-xs text-muted-foreground">
                            {joining
                                ? "No link? Ask your office admin to send you one."
                                : "You will be the admin. You can invite your colleagues next."}
                        </p>
                    </div>
                    <Button type="submit" className="w-full" disabled={busy || !value.trim()}>
                        {busy ? "One moment…" : joining ? "Join office" : "Create office"}
                    </Button>
                </form>

                <p className="text-xs text-muted-foreground text-center mt-8">
                    Signed in as {currentUser?.email}.{" "}
                    <button onClick={() => run(logout)} className="text-primary hover:underline underline-offset-2">Sign out</button>
                </p>
            </div>
        </main>
    );
}
