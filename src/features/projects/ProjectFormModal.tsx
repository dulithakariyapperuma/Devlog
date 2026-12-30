import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import PersonAvatar from "@/components/PersonAvatar";
import type { Project, ProjectStatus } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import { PROJECT_STATUS } from "./projectStatus";

interface Props {
    /** Leave out to create a new project. */
    project?: Project;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (project: Project) => void;
}

const day = (date: Date) => format(date, "yyyy-MM-dd");

export default function ProjectFormModal({ project, open, onOpenChange, onSubmit }: Props) {
    const { currentUser, allMembers } = useAuth();
    const { projects, teams } = useWorkspace();
    const myId = currentUser?.id ?? "";

    const [name, setName] = useState("");
    const [client, setClient] = useState("");
    const [description, setDescription] = useState("");
    const [status, setStatus] = useState<ProjectStatus>("active");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [memberIds, setMemberIds] = useState<string[]>([]);
    const [leadIds, setLeadIds] = useState<string[]>([]);

    // Fill the form each time it opens, not when live updates arrive behind it.
    useEffect(() => {
        if (!open) return;
        setName(project?.name ?? "");
        setClient(project?.client ?? "");
        setDescription(project?.description ?? "");
        setStatus(project?.status ?? "active");
        setStartDate(day(project?.startDate ?? new Date()));
        setEndDate(project?.endDate ? day(project.endDate) : "");
        setMemberIds(project?.memberIds ?? [myId]);
        setLeadIds(project?.leadIds ?? [myId]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const clients = useMemo(() => [...new Set(projects.map((p) => p.client).filter(Boolean))].sort(), [projects]);

    const togglePerson = (id: string, on: boolean) => {
        setMemberIds((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
        if (!on) setLeadIds((ids) => ids.filter((x) => x !== id));
    };
    const toggleLead = (id: string) =>
        setLeadIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

    const endsTooEarly = Boolean(startDate && endDate && endDate < startDate);
    const canSave = Boolean(name.trim() && startDate && !endsTooEarly);
    // Whoever starts a project runs it. The database makes sure of this too.
    const mustLead = !project && !currentUser?.isAdmin;
    const locksMeOut = Boolean(project && !currentUser?.isAdmin && !memberIds.includes(myId));

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSave) return;
        onSubmit({
            id: project?.id ?? crypto.randomUUID(),
            name: name.trim(),
            client: client.trim(),
            description: description.trim(),
            status,
            startDate: parseISO(startDate),
            endDate: endDate ? parseISO(endDate) : undefined,
            entries: project?.entries ?? [],
            chatLink: project?.chatLink ?? "",
            memberIds,
            leadIds,
            startHere: project?.startHere ?? "",
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
                    <DialogDescription>Only the people you add here can open the project. Office admins can open every project.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="project-name">Project name</Label>
                        <Input id="project-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Customer portal" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="project-client">Client or product <span className="text-muted-foreground font-normal">(optional)</span></Label>
                        <Input id="project-client" value={client} onChange={(e) => setClient(e.target.value)} list="known-clients" maxLength={80} placeholder="e.g. Harbour Foods" />
                        <datalist id="known-clients">{clients.map((c) => <option key={c} value={c} />)}</datalist>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="project-description">What is it?</Label>
                        <Textarea id="project-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="One or two sentences for someone new to the project" rows={2} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="project-status">Status</Label>
                            <Select value={status} onValueChange={(v) => setStatus(v as ProjectStatus)}>
                                <SelectTrigger id="project-status"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {Object.entries(PROJECT_STATUS).map(([id, s]) => <SelectItem key={id} value={id}>{s.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="project-start">Starts</Label>
                            <Input id="project-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="project-end">Ends</Label>
                            <Input id="project-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                        </div>
                    </div>
                    {endsTooEarly && <p className="text-sm text-destructive">The end date is before the start date.</p>}

                    <fieldset className="space-y-1.5">
                        <legend className="text-sm font-medium mb-2">People</legend>
                        {teams.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pb-2">
                                <span className="text-xs text-muted-foreground">Add a whole team:</span>
                                {teams.map((t) => (
                                    <button
                                        key={t.id} type="button" onClick={() => setMemberIds((ids) => [...new Set([...ids, ...t.personIds])])}
                                        className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary hover:text-primary max-w-full truncate"
                                    >
                                        + {t.name}
                                    </button>
                                ))}
                            </div>
                        )}
                        {allMembers.map((m) => {
                            const on = memberIds.includes(m.id);
                            const isLead = leadIds.includes(m.id);
                            const locked = mustLead && m.id === myId;
                            return (
                                <div key={m.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${on ? "border-primary/50 bg-primary/5" : "border-border"}`}>
                                    <Checkbox id={`person-${m.id}`} checked={on} disabled={locked} onCheckedChange={(v) => togglePerson(m.id, v === true)} />
                                    <label htmlFor={`person-${m.id}`} className="flex flex-1 min-w-0 items-center gap-3 cursor-pointer">
                                        <PersonAvatar person={m} />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium text-foreground truncate">{m.name}</span>
                                            <span className="block text-[11px] text-muted-foreground truncate">{m.role}</span>
                                        </span>
                                    </label>
                                    {on && (
                                        <button
                                            type="button"
                                            disabled={locked}
                                            aria-pressed={isLead}
                                            onClick={() => toggleLead(m.id)}
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${isLead
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "text-muted-foreground border-border hover:text-foreground"}`}
                                        >
                                            {isLead ? "Lead" : "Make lead"}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                        <p className="text-xs text-muted-foreground pt-1">A lead can change this project and choose who is on it.</p>
                        {locksMeOut && <p className="text-sm text-destructive">You are taking yourself off this project. You won't be able to open it any more.</p>}
                    </fieldset>

                    <div className="flex justify-end gap-3 pt-2">
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={!canSave}>{project ? "Save" : "Create project"}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
