import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { Bug, ExternalLink, Eye, LayoutGrid, Link2, List, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Project, ProjectLink } from "@/data/mockData";
import LinkFormModal from "./LinkFormModal";
import LinkIcon from "./LinkIcon";
import LinkPreview from "./LinkPreview";
import LinkPreviewModal from "./LinkPreviewModal";
import LinkRow from "./LinkRow";
import { linkKind, pinnedFirst } from "./linkKind";
import { canPreview } from "./preview";

type View = "gallery" | "list";

/**
 * The project's files and links. The files themselves stay in Google, Figma and
 * so on — DevLog shows them, it does not hold them.
 */
export default function FilesTab({ project, onAdd }: { project: Project; onAdd: () => void }) {
    const { everyone } = useAuth();
    const { links, bugs, editLink, deleteLink } = useWorkspace();
    const [editing, setEditing] = useState<ProjectLink | null>(null);
    const [deleting, setDeleting] = useState<ProjectLink | null>(null);
    const [showing, setShowing] = useState<ProjectLink | null>(null);
    const [view, setView] = useState<View>("gallery");

    const mine = useMemo(
        () => links.filter((l) => l.projectId === project.id).sort(pinnedFirst),
        [links, project.id]
    );
    const anyPreviewable = useMemo(() => mine.some((l) => canPreview(l.url)), [mine]);

    /** A small badge saying which issue a link was attached to, if any. */
    const fromIssue = (link: ProjectLink) => {
        const issue = link.issueId ? bugs.find((b) => b.id === link.issueId) : undefined;
        if (!issue) return null;
        return (
            <Link
                to={`/projects/${project.id}/issues?issue=${issue.id}`}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary hover:bg-primary/20"
                title={`From the issue: ${issue.title}`}
            >
                <Bug className="h-3 w-3 shrink-0" />
                <span className="truncate">{issue.title}</span>
            </Link>
        );
    };

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> Add a link</Button>;

    const menuFor = (link: ProjectLink) => (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Options for ${link.title}`}>
                    <MoreHorizontal className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {canPreview(link.url) && (
                    <DropdownMenuItem onSelect={() => setShowing(link)}><Eye className="h-4 w-4 mr-2" /> Preview</DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                    <a href={link.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-2" /> Open</a>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => editLink({ ...link, pinned: !link.pinned })}>
                    {link.pinned ? <><PinOff className="h-4 w-4 mr-2" /> Take off the top</> : <><Pin className="h-4 w-4 mr-2" /> Keep at the top</>}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setEditing(link)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDeleting(link)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    const modals = (
        <>
            <LinkFormModal
                link={editing ?? undefined} projectId={project.id} open={editing !== null}
                onOpenChange={(open) => { if (!open) setEditing(null); }} onSubmit={editLink}
            />
            <LinkPreviewModal link={showing} onOpenChange={(open) => { if (!open) setShowing(null); }} />
            <ConfirmDelete
                open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title="Delete this link?" text="It also comes off the tasks that use it. The file itself is not touched."
                onConfirm={() => { if (deleting) deleteLink(deleting.id); }}
            />
        </>
    );

    if (mine.length === 0) return (
        <>
            <EmptyState
                icon={Link2} title="No files or links yet"
                text="Paste links to the project's Google Docs, Sheets, Slides, boards, code and designs. DevLog shows them here, so everyone finds them in one place."
            >
                {newButton}
            </EmptyState>
            {modals}
        </>
    );

    return (
        <>
            <div className="mb-4 flex items-center justify-between gap-3">
                {anyPreviewable ? (
                    <div className="inline-flex rounded-lg border border-border p-0.5" role="group" aria-label="How to show the files">
                        <Button
                            variant={view === "gallery" ? "secondary" : "ghost"} size="sm" className="h-8 gap-1.5"
                            onClick={() => setView("gallery")} aria-pressed={view === "gallery"}
                        >
                            <LayoutGrid className="h-4 w-4" /> Previews
                        </Button>
                        <Button
                            variant={view === "list" ? "secondary" : "ghost"} size="sm" className="h-8 gap-1.5"
                            onClick={() => setView("list")} aria-pressed={view === "list"}
                        >
                            <List className="h-4 w-4" /> List
                        </Button>
                    </div>
                ) : <span />}
                {newButton}
            </div>

            {view === "gallery" && anyPreviewable ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {mine.map((link) => {
                        const who = everyone.find((m) => m.id === link.addedById);
                        const shown = canPreview(link.url);
                        return (
                            <li key={link.id} className="glass-card flex flex-col gap-3 rounded-2xl p-4">
                                <div className="flex items-start gap-2">
                                    <LinkIcon url={link.url} className="mt-0.5" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium text-foreground">
                                            {link.title}
                                            {link.pinned && <Pin className="ml-1.5 inline h-3 w-3 text-primary" aria-label="Pinned" />}
                                        </p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {linkKind(link.url).label}
                                            {who && ` · ${who.name.split(" ")[0]}`}
                                            {` · ${format(link.createdAt, "d MMM yyyy")}`}
                                        </p>
                                        <span className="mt-1 block">{fromIssue(link)}</span>
                                    </div>
                                    {menuFor(link)}
                                </div>

                                {shown ? (
                                    <button
                                        type="button" onClick={() => setShowing(link)}
                                        className="group relative block w-full overflow-hidden rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        aria-label={`Open a bigger preview of ${link.title}`}
                                    >
                                        <LinkPreview url={link.url} title={link.title} />
                                        {/* Catches the click, since a frame would swallow it. */}
                                        <span className="absolute inset-0 flex items-center justify-center bg-foreground/0 transition-colors group-hover:bg-foreground/10">
                                            <span className="rounded-full bg-background/95 px-3 py-1.5 text-xs font-medium opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                                                Open bigger
                                            </span>
                                        </span>
                                    </button>
                                ) : (
                                    <LinkPreview url={link.url} title={link.title} />
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <ul className="glass-card rounded-2xl px-5 py-2 divide-y divide-border/60">
                    {mine.map((link) => {
                        const who = everyone.find((m) => m.id === link.addedById);
                        return (
                            <li key={link.id} className="flex items-center gap-2 py-1">
                                <div className="flex-1 min-w-0">
                                    <LinkRow link={link} />
                                    <span className="ml-7 block pb-1">{fromIssue(link)}</span>
                                </div>
                                {canPreview(link.url) && (
                                    <Button
                                        variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground"
                                        onClick={() => setShowing(link)} aria-label={`Preview ${link.title}`}
                                    >
                                        <Eye className="h-4 w-4" />
                                    </Button>
                                )}
                                <span className="hidden md:block w-44 shrink-0 text-right text-xs text-muted-foreground truncate">
                                    {who ? `${who.name.split(" ")[0]}, ` : ""}{format(link.createdAt, "d MMM yyyy")}
                                </span>
                                {menuFor(link)}
                            </li>
                        );
                    })}
                </ul>
            )}

            {modals}
        </>
    );
}
