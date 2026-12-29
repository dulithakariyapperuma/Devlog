import { useState } from "react";
import Notice from "@/components/Notice";
import { Label } from "@/components/ui/label";
import { useFormAction } from "@/hooks/use-form-action";
import { usePageTitle } from "@/hooks/use-page-title";
import { useAuth } from "./AuthContext";
import AuthFrame from "./AuthFrame";
import CodeInput from "./CodeInput";

/** The second step of signing in, for people who turned it on. */
export default function CodePage() {
    const { currentUser, enterCode, logout } = useAuth();
    const [code, setCode] = useState("");
    const { busy, error, run } = useFormAction();
    usePageTitle("Enter your code");

    const check = async (value: string) => {
        if (!(await run(() => enterCode(value)))) setCode("");
    };

    return (
        <AuthFrame>
            <h1 className="text-2xl font-bold text-foreground">Enter your code</h1>
            <p className="text-muted-foreground text-sm mt-1 mb-6">Open the authenticator app on your phone and type the 6 numbers for DevLog.</p>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}
            <div className="space-y-2">
                <Label htmlFor="code">Code</Label>
                <CodeInput id="code" value={code} onChange={setCode} onComplete={check} disabled={busy} />
                <p className="text-sm text-muted-foreground h-5" role="status">{busy && "Checking…"}</p>
            </div>
            <p className="text-sm text-muted-foreground mt-6">Lost your phone? Ask an office admin to reset your two-step sign-in on the People page.</p>
            <p className="text-sm text-muted-foreground mt-4">
                Signed in as {currentUser?.email}. <button onClick={() => run(logout)} className="text-primary font-medium hover:underline underline-offset-2">Sign out</button>
            </p>
        </AuthFrame>
    );
}
