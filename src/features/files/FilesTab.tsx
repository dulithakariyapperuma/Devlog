import { useState } from "react";
import { format } from "date-fns";
import { Link2, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Project, ProjectLink } from "@/data/mockData";
import LinkFormModal from "./LinkFormModal";
import LinkRow from "./LinkRow";
import { pinnedFirst } from "./linkKind";

/** Links to the project's files. The files themselves stay in Google, GitHub and so on. */
export default function FilesTab({ project, onAdd }: { project: Project; onAdd: () => void }) {
    const { everyone } = useAuth();
    const { links, editLink, deleteLink } = useWorkspace();
    const [editing, setEditing] = useState<ProjectLink | null>(null);
    const [deleting, setDeleting] = useState<ProjectLink | null>(null);
    const mine = links.filter((l) => l.projectId === project.id).sort(pinnedFirst);

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> Add a link</Button>;

    if (mine.length === 0) return (
        <EmptyState icon={Link2} title="No files or links yet" text="Paste links to the project's Google Docs, Sheets, code and designs, so everyone finds them in one place.">
            {newButton}
        </EmptyState>
    );

    return (
        <>
            <div className="flex justify-end mb-4">{newButton}</div>
            <ul className="glass-card rounded-2xl px-5 py-2 divide-y divide-border/60">
                {mine.map((link) => {
                    const who = everyone.find((m) => m.id === link.addedById);
                    return (
                        <li key={link.id} className="flex items-center gap-2 py-1">
                            <div className="flex-1 min-w-0"><LinkRow link={link} /></div>
                            <span className="hidden md:block w-44 shrink-0 text-right text-xs text-muted-foreground truncate">
                                {who ? `${who.name.split(" ")[0]}, ` : ""}{format(link.createdAt, "d MMM yyyy")}
                            </span>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Options for ${link.title}`}>
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={() => editLink({ ...link, pinned: !link.pinned })}>
                                        {link.pinned ? <><PinOff className="h-4 w-4 mr-2" /> Take off the top</> : <><Pin className="h-4 w-4 mr-2" /> Keep at the top</>}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setEditing(link)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setDeleting(link)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </li>
                    );
                })}
            </ul>

            <LinkFormModal
                link={editing ?? undefined} projectId={project.id} open={editing !== null}
                onOpenChange={(open) => { if (!open) setEditing(null); }} onSubmit={editLink}
            />
            <ConfirmDelete
                open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title="Delete this link?" text="It also comes off the tasks that use it. The file itself is not touched."
                onConfirm={() => { if (deleting) deleteLink(deleting.id); }}
            />
        </>
    );
}
