import { useState } from "react";
import FormModal from "@/components/FormModal";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function LeaveOfficePanel() {
    const { currentUser, office, allMembers, leaveOffice } = useAuth();
    const [leaving, setLeaving] = useState(false);
    const [typed, setTyped] = useState("");
    if (!currentUser || !office) return null;

    const others = allMembers.filter((m) => m.id !== currentUser.id);
    const isLast = others.length === 0;
    const isOnlyAdmin = currentUser.isAdmin && !isLast && !others.some((m) => m.isAdmin);

    return (
        <Panel title="Leave the office">
            <p className="text-sm text-muted-foreground mb-4">
                {!isSupabaseConfigured ? "You can't leave the demo office."
                    : isOnlyAdmin ? `You are the only admin of ${office.name}. Make someone else an admin on the People page first.`
                        : isLast ? `You are the only person in ${office.name}. When you leave, the office and everything in it is deleted.`
                            : `You are in ${office.name}. You can be in one office at a time, so leave this one before you join another.`}
            </p>
            <Button variant="outline" size="sm" disabled={!isSupabaseConfigured || isOnlyAdmin} onClick={() => { setTyped(""); setLeaving(true); }}>
                {isLast ? "Leave and delete the office" : "Leave the office"}
            </Button>

            {leaving && (
                <FormModal
                    title={`Leave ${office.name}?`}
                    text={isLast
                        ? "All projects, tasks, notes, files, issues and chats of this office are deleted. This can't be undone."
                        : "You can't open its projects any more. What you wrote stays, and your open tasks and issues are free for someone else. To come back you need a new invite."}
                    action={isLast ? "Delete the office" : "Leave"}
                    danger disabled={isLast && typed.trim() !== office.name}
                    onSubmit={leaveOffice} onClose={() => setLeaving(false)}
                >
                    {isLast && (
                        <div className="space-y-2">
                            <Label htmlFor="office-name">Type <span className="font-semibold">{office.name}</span> to delete it</Label>
                            <Input id="office-name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
                        </div>
                    )}
                </FormModal>
            )}
        </Panel>
    );
}
