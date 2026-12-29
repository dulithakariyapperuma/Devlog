import { useEffect, useState } from "react";
import { format } from "date-fns";
import { useWorkspace } from "@/app/WorkspaceContext";
import Notice from "@/components/Notice";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Login } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { messageOf } from "@/lib/errors";
import type { LoginEvent } from "./loginService";

export default function LoginHistoryModal({ login, onClose }: { login: Login; onClose: () => void }) {
    const { everyone } = useAuth();
    const { getLoginHistory } = useWorkspace();
    const [events, setEvents] = useState<LoginEvent[] | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        getLoginHistory(login).then(setEvents).catch((e) => setError(messageOf(e)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [login.id]);

    const nameOf = (id?: string) => everyone.find((m) => m.id === id)?.name ?? "Someone";
    const sentence = (e: LoginEvent) => {
        const about = e.aboutId === e.personId ? "themselves" : nameOf(e.aboutId);
        return {
            created: "added this login", opened: "opened it", changed: "changed the password", deleted: "deleted it",
            shared: `gave access to ${about}`, unshared: `took access away from ${about}`,
            "shared-all": "opened it to everyone on the project", "unshared-all": "closed it to people who aren't on the list",
        }[e.action];
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="break-words pr-6">History of {login.name}</DialogTitle>
                    <DialogDescription>The last 100 things that happened. Nobody can change this list.</DialogDescription>
                </DialogHeader>
                {error && <Notice kind="error">{error}</Notice>}
                {!events && !error && <p className="py-6 text-center text-sm text-muted-foreground" role="status">Loading…</p>}
                {events?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nothing yet.</p>}
                <ul className="space-y-3">
                    {events?.map((e) => (
                        <li key={e.id} className="text-sm">
                            <p className="text-foreground break-words"><span className="font-medium">{nameOf(e.personId)}</span> {sentence(e)}</p>
                            <p className="text-xs text-muted-foreground">{format(e.at, "d MMM yyyy, HH:mm")}</p>
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
