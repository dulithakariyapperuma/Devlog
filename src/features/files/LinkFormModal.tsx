import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProjectLink } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import LinkPreview from "./LinkPreview";
import { cleanUrl, linkKind } from "./linkKind";
import { canPreview } from "./preview";

interface Props {
    /** Leave out to add a new link. */
    link?: ProjectLink;
    projectId: string;
    /** Set when the link is being added from an issue, so it belongs to it. */
    issueId?: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (link: ProjectLink) => void;
}

export default function LinkFormModal({ link, projectId, issueId, open, onOpenChange, onSubmit }: Props) {
    const { currentUser } = useAuth();
    const [address, setAddress] = useState("");
    const [title, setTitle] = useState("");

    useEffect(() => {
        if (!open) return;
        setAddress(link?.url ?? "");
        setTitle(link?.title ?? "");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const url = cleanUrl(address);
    const kind = url && linkKind(url);
    const tooLong = url !== null && url.length > 2000;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!url || tooLong || !title.trim()) return;
        onSubmit({
            id: link?.id ?? crypto.randomUUID(),
            projectId,
            title: title.trim(),
            url,
            pinned: link?.pinned ?? false,
            addedById: link?.addedById ?? currentUser?.id,
            issueId: link?.issueId ?? issueId,
            createdAt: link?.createdAt ?? new Date(),
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{link ? "Edit link" : "Add a file or link"}</DialogTitle>
                    <DialogDescription>
                        Google Docs, Sheets and Slides, Drive folders, Figma and Miro boards, GitHub or any other page.
                        Most of these are shown right here in DevLog.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="link-address">Link</Label>
                        <Input id="link-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Paste the link here" autoComplete="off" />
                        {address.trim() && !url && <p className="text-xs text-destructive">This doesn't look like a web link.</p>}
                        {tooLong && <p className="text-xs text-destructive">This link is too long to save.</p>}
                        {kind && (
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <kind.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span>{kind.label}{kind.isGoogle && ". Share it in Google too, so the team can open it."}</span>
                            </p>
                        )}
                        {url && canPreview(url) && (
                            <LinkPreview url={url} title={title.trim() || kind?.label || "Preview"} className="mt-2 h-56" fill />
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="link-title">Name</Label>
                        <Input id="link-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Client brief" />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={!url || tooLong || !title.trim()}>{link ? "Save" : "Add link"}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
