import { useState } from "react";
import { AlertCircle, Building2, KeyRound, Terminal } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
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
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const joining = mode === "join";
    const value = joining ? invite : name;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            if (joining) await joinOffice(codeFromInput(invite));
            else await createOffice(name.trim());
        } catch (err) {
            setError((err as Error).message);
            setLoading(false);
        }
    };

    const tab = (id: typeof mode, label: string, Icon: typeof Building2) => (
        <button
            type="button"
            onClick={() => { setMode(id); setError(""); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${mode === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
            <Icon className="h-3.5 w-3.5" /> {label}
        </button>
    );

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background">
            <div className="w-full max-w-sm">
                <div className="flex items-center gap-2 mb-8 justify-center">
                    <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                        <Terminal className="h-4 w-4 text-primary-foreground" />
                    </div>
                    <span className="text-xl font-bold text-foreground">DevLog</span>
                </div>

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

                {error && (
                    <div role="alert" className="flex items-center gap-2 text-xs text-red-600 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2.5 mb-5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {error}
                    </div>
                )}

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
                    <Button type="submit" className="w-full" disabled={loading || !value.trim()}>
                        {loading ? "One moment…" : joining ? "Join office" : "Create office"}
                    </Button>
                </form>

                <p className="text-xs text-muted-foreground text-center mt-8">
                    Signed in as {currentUser?.email}.{" "}
                    <button onClick={logout} className="text-primary hover:underline underline-offset-2">Sign out</button>
                </p>
            </div>
        </div>
    );
}
