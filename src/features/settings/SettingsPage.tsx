import { useEffect, useState } from "react";
import { Building2, Mail, Pencil, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/AuthContext";
import { usePageTitle } from "@/hooks/use-page-title";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import CopyButton from "@/components/CopyButton";
import ConfirmDelete from "@/components/ConfirmDelete";
import TeamsPanel from "@/features/teams/TeamsPanel";
import { gmailUrl, inviteEmail } from "@/lib/emails";
import { inviteLink } from "@/lib/invite";
import { getInvite, renewInvite, type Invite } from "@/features/auth/officeService";
import NotFoundPage from "@/app/NotFoundPage";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** For admins: the office's name, invites and teams. */
export default function SettingsPage() {
    const { currentUser, office, renameOffice } = useAuth();
    const [invite, setInvite] = useState<Invite | null>(null);
    const [newName, setNewName] = useState<string | null>(null); // null = not renaming

    usePageTitle("Settings");

    useEffect(() => {
        if (isSupabaseConfigured && currentUser?.isAdmin) getInvite().then(setInvite).catch((e) => toast.error(messageOf(e)));
    }, [currentUser?.isAdmin]);

    const makeLink = async () => {
        try {
            setInvite(await renewInvite());
        } catch (e) {
            toast.error(messageOf(e));
        }
    };

    const saveName = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await renameOffice(newName!.trim());
            setNewName(null);
        } catch (err) {
            toast.error(messageOf(err));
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
                            <CopyButton text={inviteLink(invite.code)} what="invite link" label="Copy link" />
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                            <Button asChild variant="outline" size="sm" className="gap-2">
                                <a href={gmailUrl(inviteEmail(office?.name ?? "", currentUser, inviteLink(invite.code), invite.expiresAt))} target="_blank" rel="noopener noreferrer"><Mail className="h-4 w-4" /> Write an invite in Gmail</a>
                            </Button>
                            <ConfirmDelete title="Replace the invite link?" text="The link you sent before stops working. People who joined already stay." action="Replace" onConfirm={makeLink}>
                                <Button variant="ghost" size="sm" className="gap-2"><RefreshCw className="h-4 w-4" /> Replace link</Button>
                            </ConfirmDelete>
                        </div>
                        <p className="text-xs text-muted-foreground mt-3">Anyone with this link can join {office?.name} until {format(invite.expiresAt, "d MMM yyyy")}.</p>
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

            <TeamsPanel />
        </div>
    );
}
