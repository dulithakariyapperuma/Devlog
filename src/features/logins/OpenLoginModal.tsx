import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import CopyButton from "@/components/CopyButton";
import LinkedText from "@/components/LinkedText";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Login, LoginSecret } from "@/data/mockData";
import { messageOf } from "@/lib/errors";

/** So a password doesn't stay on the screen of someone who walked away. */
const SECONDS = 90;

/** Shows a login's username and password. The database writes down who opened it. */
export default function OpenLoginModal({ login, onClose }: { login: Login; onClose: () => void }) {
    const { openLogin } = useWorkspace();
    const [secret, setSecret] = useState<LoginSecret | null>(null);
    const [error, setError] = useState("");
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let closed = false;
        openLogin(login).then((s) => { if (!closed) setSecret(s); }).catch((e) => { if (!closed) setError(messageOf(e)); });
        const timer = setTimeout(onClose, SECONDS * 1000);
        return () => { closed = true; clearTimeout(timer); };
        // Only once: opening it again would be written down again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const box = "min-w-0 flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all";
    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="break-words pr-6">{login.name}</DialogTitle>
                    <DialogDescription>The history shows that you opened it. This window closes by itself after {SECONDS} seconds.</DialogDescription>
                </DialogHeader>
                {error && <Notice kind="error">{error}</Notice>}
                {!secret && !error && <p className="py-8 text-center text-sm text-muted-foreground" role="status">Opening…</p>}
                {secret && (
                    <dl className="space-y-4 text-sm">
                        {login.url && <div><dt className="font-medium mb-1">Address</dt><dd><LinkedText text={login.url} /></dd></div>}
                        {secret.username && (
                            <div>
                                <dt className="font-medium mb-1">Username</dt>
                                <dd className="flex items-center gap-2"><span className={box}>{secret.username}</span><CopyButton text={secret.username} what="username" /></dd>
                            </div>
                        )}
                        <div>
                            <dt className="font-medium mb-1">Password or key</dt>
                            <dd className="flex items-center gap-2">
                                <span className={`${box} whitespace-pre-wrap max-h-40 overflow-y-auto`} data-private>{visible ? secret.password : "••••••••••••"}</span>
                                <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
                                    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </Button>
                                <CopyButton text={secret.password} what="password" />
                            </dd>
                        </div>
                        {secret.notes && <div><dt className="font-medium mb-1">Notes</dt><dd><LinkedText text={secret.notes} /></dd></div>}
                    </dl>
                )}
                <div className="flex justify-end"><Button variant="ghost" onClick={onClose}>Close</Button></div>
            </DialogContent>
        </Dialog>
    );
}
