import { useState } from "react";
import { format } from "date-fns";
import { Check, ChevronDown, Layers, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import LinkedText from "@/components/LinkedText";
import PersonAvatar from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { BugReport, BugStatus, Project } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import BugFormModal from "./BugFormModal";
import { PRIORITIES, SEVERITIES, STATUSES } from "./labels";

const NEXT: Record<BugStatus, BugStatus> = { open: "in-review", "in-review": "resolved", resolved: "closed", closed: "open" };
const badge = "rounded-full px-2.5 py-0.5 text-[11px] font-semibold";

export default function BugCard({ bug, project, startsOpen }: { bug: BugReport; project: Project; startsOpen: boolean }) {
    const { everyone } = useAuth();
    const { editBug, deleteBug } = useWorkspace();
    const [open, setOpen] = useState(startsOpen);
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const reporter = everyone.find((m) => m.id === bug.reportedById);
    const assignee = everyone.find((m) => m.id === bug.assigneeId);
    const severity = SEVERITIES[bug.severity], status = STATUSES[bug.status], next = NEXT[bug.status];
    const more = [
        ["How to see it", bug.stepsToReproduce], ["What should happen", bug.expectedBehavior],
        ["What happens instead", bug.actualBehavior], ["Screenshot or video", bug.screenshotNote],
    ].filter(([, text]) => text) as [string, string][];

    return (
        <li className={`glass-card rounded-2xl p-5 border-l-[3px] ${severity.edge} ${startsOpen ? "ring-2 ring-primary/50" : ""}`}>
            <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                        <span className={`${badge} ${status.badge}`}>{status.label}</span>
                        <span className={`${badge} ${severity.badge}`}>{severity.label}</span>
                        <span className={`${badge} bg-muted text-muted-foreground`}>{PRIORITIES[bug.priority]}</span>
                    </div>
                    <h2 className="font-semibold text-foreground leading-snug break-words">{bug.title}</h2>
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 -mr-1.5 text-muted-foreground" aria-label={`Options for ${bug.title}`}><MoreHorizontal className="h-4 w-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {(Object.keys(STATUSES) as BugStatus[]).filter((s) => s !== bug.status).map((s) => (
                            <DropdownMenuItem key={s} onSelect={() => editBug(bug.id, { status: s })}>Mark as {STATUSES[s].label.toLowerCase()}</DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setDeleting(true)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1.5"><Layers className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{bug.module}</span></p>
            <LinkedText text={bug.description} className={`mt-3 text-muted-foreground ${open ? "" : "line-clamp-3"}`} />

            {open && (
                <div className="mt-4 space-y-3">
                    {more.map(([title, text]) => (
                        <section key={title} className="rounded-xl bg-muted/50 p-3">
                            <h3 className="text-xs font-semibold text-foreground mb-1">{title}</h3>
                            <LinkedText text={text} className="text-muted-foreground" />
                        </section>
                    ))}
                    <p className="text-xs text-muted-foreground">
                        Reported by {reporter?.name ?? "someone who left"} on {format(bug.timestamp, "d MMM yyyy")}. Last change {format(bug.updatedAt, "d MMM yyyy, h:mm a")}.
                    </p>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-4 pt-3 border-t border-border/60">
                <span className="flex flex-1 min-w-[8rem] items-center gap-2 text-xs text-muted-foreground">
                    {assignee ? <><PersonAvatar person={assignee} className="h-6 w-6 text-[8px]" /> <span className="truncate">{assignee.name}</span></> : "Nobody is fixing it yet"}
                </span>
                <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)} className="gap-1.5 text-muted-foreground">
                    {open ? "Less" : "Details"} <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => editBug(bug.id, { status: next })}>
                    {bug.status === "closed" ? "Open again" : <><Check className="h-4 w-4" /> {STATUSES[next].label}</>}
                </Button>
            </div>

            {editing && (
                <BugFormModal
                    project={project} bug={bug} onClose={() => setEditing(false)}
                    onSubmit={({ title, module, description, severity, priority, assigneeId, stepsToReproduce, expectedBehavior, actualBehavior, screenshotNote }) => {
                        editBug(bug.id, { title, module, description, severity, priority, assigneeId, stepsToReproduce, expectedBehavior, actualBehavior, screenshotNote });
                    }}
                />
            )}
            <ConfirmDelete
                open={deleting} onOpenChange={setDeleting} title="Delete this bug?"
                text="This can't be undone. To keep a record of it, mark it as closed instead." onConfirm={() => deleteBug(bug.id)}
            />
        </li>
    );
}
