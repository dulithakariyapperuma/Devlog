import { useState, type FormEvent } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import Notice from "@/components/Notice";
import Panel from "@/components/Panel";
import PersonAvatar from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthContext";
import { initials } from "@/features/auth/authService";
import { useFormAction } from "@/hooks/use-form-action";
import { usePageTitle } from "@/hooks/use-page-title";
import { messageOf } from "@/lib/errors";
import LeaveOfficePanel from "./LeaveOfficePanel";
import PasswordPanel from "./PasswordPanel";
import TwoStepPanel from "./TwoStepPanel";

/** Your own name, password, two-step sign-in and office. */
export default function AccountPage() {
    const { currentUser, updateCurrentUser, logout } = useAuth();
    const [name, setName] = useState(currentUser!.name);
    const [role, setRole] = useState(currentUser!.role);
    const { busy, error, run } = useFormAction();
    usePageTitle("Your account");

    const changed = name.trim() !== currentUser!.name || role.trim() !== currentUser!.role;
    const save = async (e: FormEvent) => {
        e.preventDefault();
        if (await run(() => updateCurrentUser({ name: name.trim(), role: role.trim() }))) toast.success("Saved.");
    };

    return (
        <div className="max-w-2xl grid grid-cols-1 gap-5">
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-foreground">Your account</h1>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => logout().catch((e) => toast.error(messageOf(e)))}>
                    <LogOut className="h-4 w-4" /> Sign out
                </Button>
            </div>

            <Panel title="About you">
                <form onSubmit={save} className="space-y-4">
                    <div className="flex items-center gap-4">
                        <PersonAvatar person={{ ...currentUser!, name, avatar: initials(name) }} className="h-14 w-14 rounded-2xl text-base" />
                        <p className="min-w-0 text-sm text-muted-foreground">You sign in with <span className="font-medium text-foreground break-all">{currentUser!.email}</span></p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="account-name">Your name</Label>
                            <Input id="account-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="account-role">What you do</Label>
                            <Input id="account-role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} placeholder="e.g. Backend developer" />
                        </div>
                    </div>
                    {error && <Notice kind="error">{error}</Notice>}
                    <Button type="submit" size="sm" disabled={!changed || !name.trim() || busy}>{busy ? "Saving…" : "Save"}</Button>
                </form>
            </Panel>
            <TwoStepPanel />
            <PasswordPanel />
            <LeaveOfficePanel />
        </div>
    );
}
