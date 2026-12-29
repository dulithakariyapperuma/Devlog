import { useEffect, useState } from "react";
import { Building2, Check, Copy, Pencil, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inviteLink } from "@/lib/invite";
import { getInvite, renewInvite, type Invite } from "@/features/auth/officeService";
import NotFoundPage from "@/app/NotFoundPage";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** For admins: rename the office and invite people. */
export default function SettingsPage() {
    const { currentUser, office, renameOffice } = useAuth();
    const [invite, setInvite] = useState<Invite | null>(null);
    const [copied, setCopied] = useState(false);
    const [newName, setNewName] = useState<string | null>(null); // null = not renaming

    useEffect(() => {
        if (isSupabaseConfigured && currentUser?.isAdmin) getInvite().then(setInvite).catch((e: Error) => toast.error(e.message));
    }, [currentUser?.isAdmin]);

    const makeLink = async () => {
        try {
            setInvite(await renewInvite());
            setCopied(false);
        } catch (e) {
            toast.error((e as Error).message);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(inviteLink(invite!.code));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Couldn't copy. Select the link and copy it yourself.");
        }
    };

    const saveName = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await renameOffice(newName!.trim());
            setNewName(null);
        } catch (err) {
            toast.error((err as Error).message);
        }
    };

    if (!currentUser?.isAdmin) {
        return <NotFoundPage title="Only office admins can change settings" text="Ask one of them if something needs to change." />;
    }

    return (
        <div className="max-w-2xl grid grid-cols-1 gap-5">
            <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            <Panel title="Office name">
                {newName === null ? (
                    <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-semibold text-foreground truncate">{office?.name}</span>
                        <Button variant="ghost" size="sm" onClick={() => setNewName(office?.name ?? "")}>
                            <Pencil className="h-3.5 w-3.5 mr-1.5" /> Rename
                        </Button>
                    </div>
                ) : (
                    <form onSubmit={saveName} className="flex items-center gap-2">
                        <Input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} aria-label="Office name" autoFocus />
                        <Button type="submit" size="sm" disabled={!newName.trim()}>Save</Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setNewName(null)}>Cancel</Button>
                    </form>
                )}
            </Panel>

            <Panel title="Invite people">
                {!isSupabaseConfigured ? (
                    <p className="text-sm text-muted-foreground">This demo has no database, so nobody else can join it.</p>
                ) : invite ? (
                    <>
                        <div className="flex items-center gap-2">
                            <Input readOnly value={inviteLink(invite.code)} onFocus={(e) => e.target.select()} aria-label="Invite link" />
                            <Button size="sm" onClick={copyLink} className="shrink-0">
                                {copied ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
                                {copied ? "Copied" : "Copy link"}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                            Anyone with this link can join until {format(invite.expiresAt, "d MMM yyyy")}.{" "}
                            <button onClick={makeLink} className="text-primary hover:underline underline-offset-2">
                                <RefreshCw className="inline h-3 w-3 mr-0.5" /> Replace link
                            </button>
                        </p>
                    </>
                ) : (
                    <>
                        <Button size="sm" onClick={makeLink}>Create invite link</Button>
                        <p className="text-xs text-muted-foreground mt-2">Send one link to everyone. It works for 7 days.</p>
                    </>
                )}
                <p className="text-xs text-muted-foreground mt-3">
                    New people see no projects at first. Add them on the project's own page.
                </p>
            </Panel>
        </div>
    );
}
