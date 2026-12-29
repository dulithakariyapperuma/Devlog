import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import Notice from "@/components/Notice";
import Panel from "@/components/Panel";
import PasswordInput from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthContext";
import NewPasswordFields, { passwordProblem } from "@/features/auth/NewPasswordFields";
import { checkPassword, setPassword } from "@/features/auth/authService";
import { useFormAction } from "@/hooks/use-form-action";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function PasswordPanel() {
    const { currentUser } = useAuth();
    const [open, setOpen] = useState(false);
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [repeated, setRepeated] = useState("");
    const { busy, error, setError, run } = useFormAction();

    const close = () => { setOpen(false); setCurrent(""); setNext(""); setRepeated(""); setError(""); };

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const saved = await run(async () => {
            const problem = passwordProblem(next, repeated);
            if (problem) throw new Error(problem);
            await checkPassword(currentUser!.email, current);
            await setPassword(next);
        });
        if (!saved) return;
        toast.success("Your new password is saved. Your other devices are signed out.");
        close();
    };

    return (
        <Panel title="Password">
            {!isSupabaseConfigured ? <p className="text-sm text-muted-foreground">You can't change it in the demo.</p>
                : !open ? <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Change password</Button>
                    : (
                        <form onSubmit={save} className="space-y-4 max-w-sm">
                            <input type="email" value={currentUser?.email ?? ""} readOnly hidden autoComplete="username" />
                            <div className="space-y-2">
                                <Label htmlFor="current-password">Current password</Label>
                                <PasswordInput id="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus autoComplete="current-password" />
                            </div>
                            <NewPasswordFields password={next} repeated={repeated} onPassword={setNext} onRepeated={setRepeated} label="New password" />
                            {error && <Notice kind="error">{error}</Notice>}
                            <div className="flex gap-3">
                                <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
                                <Button type="button" size="sm" variant="ghost" onClick={close}>Cancel</Button>
                            </div>
                        </form>
                    )}
        </Panel>
    );
}
