import type { FormEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFormAction } from "@/hooks/use-form-action";
import Notice from "./Notice";

interface Props {
    title: string;
    text: string;
    /** What the main button says. */
    action: string;
    /** It stays open and shows why when this throws. */
    onSubmit: () => unknown;
    onClose: () => void;
    disabled?: boolean;
    /** For something that can't be undone. */
    danger?: boolean;
    children: ReactNode;
}

/** A form in a window. Show it only while it is needed, so it always starts fresh. */
export default function FormModal({ title, text, action, onSubmit, onClose, disabled, danger, children }: Props) {
    const { busy, error, run } = useFormAction();
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        e.stopPropagation(); // it may be opened from inside another form
        if (disabled || busy) return;
        if (await run(async () => onSubmit())) onClose();
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{text}</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4 min-w-0">
                    {children}
                    {error && <Notice kind="error">{error}</Notice>}
                    <div className="flex justify-end gap-3 pt-2">
                        <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
                        <Button type="submit" disabled={disabled || busy} className={danger ? "bg-red-600 text-white hover:bg-red-700" : ""}>{busy ? "One moment…" : action}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
