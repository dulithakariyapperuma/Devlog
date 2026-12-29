import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import { usePageTitle } from "@/hooks/use-page-title";
import { useAuth } from "./AuthContext";
import AuthFrame from "./AuthFrame";
import NewPasswordFields, { passwordProblem } from "./NewPasswordFields";

/** Opened by the link in the "forgot password" email. */
export default function NewPasswordPage() {
    const { currentUser, resetPassword } = useAuth();
    const [password, setPassword] = useState("");
    const [repeated, setRepeated] = useState("");
    const { busy, error, run } = useFormAction();
    usePageTitle("Choose a new password");

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const saved = await run(async () => {
            const problem = passwordProblem(password, repeated);
            if (problem) throw new Error(problem);
            await resetPassword(password);
        });
        if (saved) toast.success("Your new password is saved.");
    };

    return (
        <AuthFrame>
            <h1 className="text-2xl font-bold text-foreground">Choose a new password</h1>
            <p className="text-muted-foreground text-sm mt-1 mb-6">For {currentUser?.email}. You'll be signed out on your other devices.</p>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}
            <form onSubmit={save} className="space-y-4">
                <input type="email" value={currentUser?.email ?? ""} readOnly hidden autoComplete="username" />
                <NewPasswordFields password={password} repeated={repeated} onPassword={setPassword} onRepeated={setRepeated} label="New password" />
                <Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save and continue"}</Button>
            </form>
        </AuthFrame>
    );
}
