import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/app/WorkspaceContext";
import FormModal from "@/components/FormModal";
import Notice from "@/components/Notice";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TeamMember } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { getKnownLogins, type KnownLogin } from "@/features/logins/loginService";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";

const NOBODY = "nobody"; // the select can't hold an empty value

/** The checklist for when someone leaves: their open work, and the passwords they know. */
export default function RemovePersonModal({ person, onClose }: { person: TeamMember; onClose: () => void }) {
    const { office, allMembers, removeMember } = useAuth();
    const { projects, tasks, bugs, logins, loadAgain, personLeft } = useWorkspace();
    const [handOverTo, setHandOverTo] = useState(NOBODY);
    const [known, setKnown] = useState<KnownLogin[] | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        loadAgain();
        if (isSupabaseConfigured) getKnownLogins(person.id).then(setKnown).catch((e) => setError(messageOf(e)));
        else setKnown(logins.filter((l) => l.personIds.includes(person.id)).map((l) => ({
            id: l.id, name: l.name, projectId: l.projectId, projectName: projects.find((p) => p.id === l.projectId)?.name ?? "",
        })));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [person.id]);

    const taskCount = tasks.filter((t) => t.assigneeId === person.id && t.status !== "done").length;
    const bugCount = bugs.filter((b) => b.assigneeId === person.id && (b.status === "open" || b.status === "in-review")).length;
    const work = [taskCount > 0 && `${taskCount} open ${taskCount === 1 ? "task" : "tasks"}`, bugCount > 0 && `${bugCount} open ${bugCount === 1 ? "bug" : "bugs"}`]
        .filter(Boolean).join(" and ");
    const first = person.name.split(" ")[0];

    const remove = async () => {
        const next = handOverTo === NOBODY ? undefined : handOverTo;
        await removeMember(person.id, next);
        toast.success(`${person.name} is removed from ${office?.name}.`);
        personLeft(person.id, next).catch((e) => toast.error(messageOf(e)));
    };

    return (
        <FormModal
            title={`Remove ${person.name}?`} text={`${first} loses access to ${office?.name} straight away. What they wrote stays. Your invite link is replaced, so they can't use it to come back.`}
            action="Remove" danger onSubmit={remove} onClose={onClose}
        >
            {work ? (
                <div className="space-y-2">
                    <Label htmlFor="hand-over">{first} has {work}. Who takes over?</Label>
                    <Select value={handOverTo} onValueChange={setHandOverTo}>
                        <SelectTrigger id="hand-over"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NOBODY}>Nobody yet</SelectItem>
                            {allMembers.filter((m) => m.id !== person.id).map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">This person is also added to those projects.</p>
                </div>
            ) : <p className="text-sm text-muted-foreground">{first} has no open tasks or bugs.</p>}

            <section>
                <h3 className="text-sm font-medium text-foreground mb-2">Passwords {first} knows</h3>
                {error && <Notice kind="error">{error}</Notice>}
                {!known && !error && <p className="text-sm text-muted-foreground" role="status">Looking…</p>}
                {known?.length === 0 && <p className="text-sm text-muted-foreground">None of the saved logins.</p>}
                {known && known.length > 0 && (
                    <>
                        <ul className="space-y-1.5 mb-3">
                            {known.map((l) => (
                                <li key={l.id} className="flex items-center gap-3 text-sm">
                                    <KeyRound className="h-4 w-4 shrink-0 text-primary" />
                                    <span className="min-w-0 flex-1 truncate text-foreground">{l.name}</span>
                                    <span className="max-w-[45%] truncate text-xs text-muted-foreground">{l.projectName}</span>
                                </li>
                            ))}
                        </ul>
                        <Notice>Please change these passwords. DevLog reminds the people who can open them until it's done.</Notice>
                    </>
                )}
            </section>
        </FormModal>
    );
}
