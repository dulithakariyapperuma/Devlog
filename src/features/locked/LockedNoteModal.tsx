import { useState } from "react";
import FormModal from "@/components/FormModal";
import Notice from "@/components/Notice";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { lock, pinProblem, SHORTEST_PIN } from "./lock";
import type { Locked } from "./lock";

interface Props {
    /** The title when an existing note is being rewritten. */
    was?: { id: string; title: string; text: string };
    onSave: (title: string, locked: Locked) => Promise<void> | void;
    onClose: () => void;
}

/**
 * Writing a locked note.
 *
 * The words are locked here, in the browser, before anything is sent. The PIN
 * is never saved anywhere, which is the whole point and also the catch: there
 * is no way to recover a note whose PIN is forgotten, so the form says so.
 */
export default function LockedNoteModal({ was, onSave, onClose }: Props) {
    const [title, setTitle] = useState(was?.title ?? "");
    const [text, setText] = useState(was?.text ?? "");
    const [pin, setPin] = useState("");
    const [again, setAgain] = useState("");

    const badPin = pin ? pinProblem(pin) : null;
    const mismatch = again.length > 0 && pin !== again;
    const ready = Boolean(title.trim() && text.trim() && pin && !badPin && pin === again);

    const save = async () => {
        await onSave(title.trim(), await lock(text, pin));
    };

    return (
        <FormModal
            title={was ? "Rewrite this locked note" : "Write a locked note"}
            text="Only you can open this, and only with the PIN you choose here."
            action={was ? "Lock it again" : "Lock it"}
            onSubmit={save}
            onClose={onClose}
            disabled={!ready}
        >
            <div>
                <Label htmlFor="locked-title">Title</Label>
                <Input
                    id="locked-title" value={title} onChange={(e) => setTitle(e.target.value)}
                    maxLength={200} autoFocus placeholder="What this note is about"
                />
                <p className="mt-1 text-xs text-muted-foreground">The title is <strong>not</strong> locked — it is how you find the note. Keep it out of the title.</p>
            </div>

            <div>
                <Label htmlFor="locked-text">The note</Label>
                <Textarea
                    id="locked-text" value={text} onChange={(e) => setText(e.target.value)}
                    rows={7} maxLength={20000} placeholder="Only you will be able to read this."
                />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
                <div>
                    <Label htmlFor="locked-pin">PIN</Label>
                    <Input
                        id="locked-pin" type="password" value={pin} onChange={(e) => setPin(e.target.value)}
                        autoComplete="new-password" placeholder={"•".repeat(SHORTEST_PIN)}
                    />
                </div>
                <div>
                    <Label htmlFor="locked-again">PIN again</Label>
                    <Input
                        id="locked-again" type="password" value={again} onChange={(e) => setAgain(e.target.value)}
                        autoComplete="new-password" placeholder={"•".repeat(SHORTEST_PIN)}
                    />
                </div>
            </div>

            {badPin && <Notice kind="error">{badPin}</Notice>}
            {!badPin && mismatch && <Notice kind="error">The two PINs are different.</Notice>}

            <Notice kind="warning">
                Nobody can recover this for you — not your admin, not DevLog. Forget the PIN and the note is gone for good.
            </Notice>
        </FormModal>
    );
}
