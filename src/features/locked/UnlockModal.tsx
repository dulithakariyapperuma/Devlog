import { useState } from "react";
import { Copy, Lock } from "lucide-react";
import { toast } from "sonner";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { messageOf } from "@/lib/errors";
import { unlock } from "./lock";
import type { LockedNote } from "./lockedService";

/**
 * Opening a locked note.
 *
 * Closing the window forgets the words again: they are never put anywhere but
 * this one piece of state, so moving away from the screen re-locks the note
 * without anyone having to remember to.
 */
export default function UnlockModal({ note, onClose }: { note: LockedNote; onClose: () => void }) {
    const [pin, setPin] = useState("");
    const [text, setText] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const open = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pin || busy) return;
        setBusy(true);
        setError("");
        try {
            setText(await unlock(note, pin));
            setPin("");
        } catch (problem) {
            setError(messageOf(problem));
        } finally {
            setBusy(false);
        }
    };

    const copy = () => {
        if (text === null) return;
        navigator.clipboard.writeText(text)
            .then(() => toast.success("Copied. Your clipboard is not locked — paste it soon."))
            .catch(() => toast.error("Couldn't copy it."));
    };

    return (
        <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Lock className="h-4 w-4 shrink-0" /> {note.title}</DialogTitle>
                    <DialogDescription>
                        {text === null ? "Type the PIN you locked this with." : "Close this window to lock it again."}
                    </DialogDescription>
                </DialogHeader>

                {text === null ? (
                    <form onSubmit={open} className="space-y-4">
                        <div>
                            <Label htmlFor="unlock-pin">PIN</Label>
                            <Input
                                id="unlock-pin" type="password" value={pin} autoFocus autoComplete="off"
                                onChange={(e) => { setPin(e.target.value); setError(""); }}
                            />
                        </div>
                        {error && <Notice kind="error">{error}</Notice>}
                        <div className="flex justify-end gap-3 pt-1">
                            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                            <Button type="submit" disabled={!pin || busy}>{busy ? "Opening…" : "Open it"}</Button>
                        </div>
                    </form>
                ) : (
                    <div className="space-y-3">
                        <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground">{text}</p>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={copy}>
                                <Copy className="h-3.5 w-3.5" /> Copy
                            </Button>
                            <Button type="button" size="sm" onClick={onClose}>Lock it again</Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
