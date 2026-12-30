import { useEffect, useState } from "react";
import { BellRing, Check, ExternalLink, MessageSquarePlus, Pencil, X } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Project } from "@/data/mockData";
import { chatPlace, cleanChatLink } from "./chatLink";

/**
 * A link to where the project's team already talks.
 *
 * DevLog's bell only rings for someone who has DevLog open. Everyone's phone
 * already buzzes for Google Chat or WhatsApp, so the quickest way not to miss
 * anything is to keep that place one tap away — and to say so plainly, rather
 * than let people assume DevLog will reach them when it can't.
 */
export default function TeamChatLink({ project }: { project: Project }) {
    const { saveChatLink } = useWorkspace();
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(project.chatLink);

    useEffect(() => { if (editing) setDraft(project.chatLink); }, [editing, project.chatLink]);

    const tidy = cleanChatLink(draft);
    const place = project.chatLink ? chatPlace(project.chatLink) : null;

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        if (tidy === null) return;
        saveChatLink(project.id, tidy);
        setEditing(false);
    };

    if (editing) {
        return (
            <form onSubmit={save} className="rounded-xl border border-border bg-muted/30 p-4">
                <Label htmlFor="chat-link" className="text-sm">Where does this team already talk?</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                    Paste the Google Chat space, WhatsApp group, Slack channel or Teams link. Everyone on the project sees it.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                    <Input
                        id="chat-link" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus
                        placeholder="https://chat.google.com/room/…" className="min-w-[12rem] flex-1" autoComplete="off"
                    />
                    <Button type="submit" disabled={tidy === null} className="gap-1.5">
                        <Check className="h-4 w-4" /> Save
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setEditing(false)} className="gap-1.5">
                        <X className="h-4 w-4" /> Cancel
                    </Button>
                </div>
                {draft.trim() && tidy === null && (
                    <p className="mt-2 text-xs text-destructive">That isn't a web link. It has to start with https://.</p>
                )}
                {project.chatLink && (
                    <Button
                        type="button" variant="ghost" size="sm"
                        className="mt-2 h-7 text-xs text-muted-foreground"
                        onClick={() => { saveChatLink(project.id, ""); setEditing(false); }}
                    >
                        Remove the link
                    </Button>
                )}
            </form>
        );
    }

    if (!project.chatLink) {
        return (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-4">
                <BellRing className="h-5 w-5 shrink-0 text-muted-foreground" />
                <p className="min-w-[12rem] flex-1 text-sm text-muted-foreground">
                    This chat only reaches people who have DevLog open. Add the team's Google Chat or WhatsApp group so nobody misses a message.
                </p>
                <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={() => setEditing(true)}>
                    <MessageSquarePlus className="h-4 w-4" /> Add the team's chat
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <BellRing className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-[10rem] flex-1">
                <p className="text-sm font-medium text-foreground">This team also talks on {place?.label}</p>
                <p className="text-xs text-muted-foreground">Post there when it can't wait — that's where phones buzz.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                <Button asChild size="sm" className="gap-1.5">
                    <a href={project.chatLink} target="_blank" rel="noopener noreferrer">
                        Open {place?.known ? place.label : "chat"} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                </Button>
                <Button
                    variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground"
                    onClick={() => setEditing(true)} aria-label="Change the team's chat link"
                >
                    <Pencil className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
