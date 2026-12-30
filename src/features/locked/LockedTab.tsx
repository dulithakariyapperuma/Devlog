import { useCallback, useEffect, useState } from "react";
import { Lock, LockKeyhole, Plus, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import ConfirmDelete from "@/components/ConfirmDelete";
import EmptyState from "@/components/EmptyState";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase";
import { messageOf } from "@/lib/errors";
import type { Project } from "@/data/mockData";
import LockedNoteModal from "./LockedNoteModal";
import UnlockModal from "./UnlockModal";
import type { Locked } from "./lock";
import * as api from "./lockedService";

/**
 * The project's locked notes — yours alone.
 *
 * These are loaded here rather than kept in the workspace, because nobody
 * else's ever arrive: the database returns only the signed-in person's rows.
 */
export default function LockedTab({ project }: { project: Project }) {
    const [notes, setNotes] = useState<api.LockedNote[] | null>(null);
    const [error, setError] = useState("");
    const [writing, setWriting] = useState(false);
    const [opening, setOpening] = useState<api.LockedNote | null>(null);
    const [deleting, setDeleting] = useState<api.LockedNote | null>(null);

    const load = useCallback(() => {
        if (!isSupabaseConfigured) { setNotes([]); return; }
        api.getLockedNotes()
            .then((all) => setNotes(all.filter((n) => n.projectId === project.id)))
            .catch((problem) => setError(messageOf(problem)));
    }, [project.id]);

    useEffect(load, [load]);

    const save = async (title: string, locked: Locked) => {
        if (isSupabaseConfigured) {
            await api.createLockedNote(project.id, title, locked);
            load();
        } else {
            // In the demo there is nowhere to send it, but the locking itself
            // is real: these are the same locked bytes the server would get.
            const now = new Date();
            setNotes((all) => [
                { id: crypto.randomUUID(), projectId: project.id, authorId: "me", title, ...locked, createdAt: now, updatedAt: now },
                ...(all ?? []),
            ]);
        }
        toast.success("Locked. Only your PIN opens it.");
    };

    const remove = async () => {
        if (!deleting) return;
        if (isSupabaseConfigured) {
            await api.deleteLockedNote(deleting.id);
            load();
        } else {
            setNotes((all) => (all ?? []).filter((n) => n.id !== deleting.id));
        }
        setDeleting(null);
        toast.success("The note is gone.");
    };

    return (
        <section className="max-w-3xl space-y-4">
            <Notice kind="info">
                These notes are locked in your browser before they are sent. Nobody else can read them — not your team,
                not an admin, not DevLog. <strong>Passwords your team shares belong in your password manager, not here.</strong>
            </Notice>

            {error && <Notice kind="error">{error}</Notice>}

            {notes !== null && notes.length > 0 && (
                <>
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{notes.length} locked {notes.length === 1 ? "note" : "notes"}</p>
                        <Button size="sm" className="gap-1.5" onClick={() => setWriting(true)}>
                            <Plus className="h-4 w-4" /> Write one
                        </Button>
                    </div>
                    <ul className="space-y-2">
                        {notes.map((note) => (
                            <li key={note.id} className="glass-card flex items-center gap-3 rounded-xl p-3.5">
                                <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">{note.title}</p>
                                    <p className="text-xs text-muted-foreground">
                                        Locked {formatDistanceToNow(note.updatedAt, { addSuffix: true })}
                                    </p>
                                </div>
                                <Button size="sm" variant="outline" className="gap-1.5 shrink-0" onClick={() => setOpening(note)}>
                                    <Lock className="h-3.5 w-3.5" /> Open
                                </Button>
                                <Button
                                    size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground"
                                    aria-label={`Delete ${note.title}`} onClick={() => setDeleting(note)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {notes !== null && notes.length === 0 && (
                <EmptyState
                    icon={LockKeyhole}
                    title="No locked notes yet"
                    text="For the things only you should see: a reminder, a draft, something you're not ready to share."
                >
                    <Button className="gap-1.5" onClick={() => setWriting(true)}><Plus className="h-4 w-4" /> Write one</Button>
                </EmptyState>
            )}

            {notes === null && !error && <p className="py-10 text-center text-sm text-muted-foreground" role="status">Looking…</p>}

            {writing && <LockedNoteModal onSave={save} onClose={() => setWriting(false)} />}
            {opening && <UnlockModal note={opening} onClose={() => setOpening(null)} />}
            {deleting && (
                <ConfirmDelete
                    open onOpenChange={(isOpen) => { if (!isOpen) setDeleting(null); }}
                    title="Delete this locked note?"
                    text={`"${deleting.title}" is deleted for good. Even with the PIN, there will be nothing left to open.`}
                    action="Delete it"
                    onConfirm={remove}
                />
            )}
        </section>
    );
}
