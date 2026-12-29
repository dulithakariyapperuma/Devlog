import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, ChevronDown, MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import LinkedText from "@/components/LinkedText";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Guide, Project } from "@/data/mockData";
import GuideFormModal from "./GuideFormModal";

interface Props {
    project: Project;
    onAdd: () => void;
    /** Starts a new task with the guide's steps. */
    onUse: (guide: Guide) => void;
}

/** The project's guides. "?guide=ID" opens one of them. */
export default function GuideList({ project, onAdd, onUse }: Props) {
    const { guides, editGuide, deleteGuide } = useWorkspace();
    const [params] = useSearchParams();
    const pointedId = params.get("guide");
    const [openId, setOpenId] = useState(pointedId);
    useEffect(() => { if (pointedId) setOpenId(pointedId); }, [pointedId]);
    const [editing, setEditing] = useState<Guide | null>(null);
    const [deleting, setDeleting] = useState<Guide | null>(null);
    const mine = guides.filter((g) => g.projectId === project.id);

    return (
        <Panel title="Guides" className="mb-6" action={<button onClick={onAdd} className="text-sm font-medium text-primary hover:underline underline-offset-2">New guide</button>}>
            {mine.length === 0 && <p className="text-sm text-muted-foreground">Steps you do again and again, such as a release. Write them once and start tasks from them.</p>}
            <ul className="divide-y divide-border/60 -my-2">
                {mine.map((guide) => {
                    const open = guide.id === openId;
                    return (
                        <li key={guide.id} className="py-2">
                            <div className="flex items-center gap-2">
                                <button
                                    aria-expanded={open} onClick={() => setOpenId(open ? null : guide.id)}
                                    className="flex flex-1 min-w-0 items-center gap-3 rounded-lg px-2 py-2 -mx-2 text-left hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                                    <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">{guide.title}</span>
                                    <span className="shrink-0 text-xs text-muted-foreground">{guide.steps.length} {guide.steps.length === 1 ? "step" : "steps"}</span>
                                    <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
                                </button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Options for ${guide.title}`}><MoreHorizontal className="h-4 w-4" /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onSelect={() => onUse(guide)}><Play className="h-4 w-4 mr-2" /> Start a task from it</DropdownMenuItem>
                                        <DropdownMenuItem onSelect={() => setEditing(guide)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                                        <DropdownMenuItem onSelect={() => setDeleting(guide)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            {open && (
                                <div className="pl-7 pr-2 pt-2 pb-3">
                                    {guide.details && <LinkedText text={guide.details} className="mb-3 text-muted-foreground" />}
                                    <ol className="list-decimal pl-5 space-y-1 text-sm text-foreground">
                                        {guide.steps.map((step, i) => <li key={i} className="break-words">{step}</li>)}
                                    </ol>
                                    <Button size="sm" className="mt-4 gap-2" onClick={() => onUse(guide)}><Play className="h-4 w-4" /> Start a task from it</Button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>

            {editing && <GuideFormModal projectId={project.id} guide={editing} onSubmit={editGuide} onClose={() => setEditing(null)} />}
            <ConfirmDelete
                open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title="Delete this guide?" text="Tasks that were started from it keep their steps."
                onConfirm={() => { if (deleting) deleteGuide(deleting.id); }}
            />
        </Panel>
    );
}
