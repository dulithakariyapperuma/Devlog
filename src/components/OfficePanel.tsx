import { useEffect, useState } from "react";
import { Building2, Check, Copy, Pencil, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inviteLink } from "@/lib/invite";
import { getInvite, renewInvite, type Invite } from "@/services/officeService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Admin tools at the top of the Team page: rename the office and invite people. */
export default function OfficePanel() {
    const { office, renameOffice } = useAuth();
    const [invite, setInvite] = useState<Invite | null>(null);
    const [copied, setCopied] = useState(false);
    const [newName, setNewName] = useState<string | null>(null); // null = not renaming

    useEffect(() => {
        if (isSupabaseConfigured) getInvite().then(setInvite).catch((e: Error) => toast.error(e.message));
    }, []);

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

    return (
        <section className="glass-card rounded-2xl p-5 mb-6 grid gap-5 md:grid-cols-2">
            <div>
                <h2 className="text-xs font-semibold text-muted-foreground mb-2">Office</h2>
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
            </div>

            <div>
                <h2 className="text-xs font-semibold text-muted-foreground mb-2">Invite colleagues</h2>
                {invite ? (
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
            </div>
        </section>
    );
}
