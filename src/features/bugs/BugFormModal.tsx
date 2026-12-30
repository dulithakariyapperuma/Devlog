import { useMemo, useState } from "react";
import { useWorkspace } from "@/app/WorkspaceContext";
import FormModal from "@/components/FormModal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { BugPriority, BugReport, BugSeverity, Project } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import SeenBefore from "@/features/search/SeenBefore";
import { bugsAsPast, notesAsPast } from "@/features/search/pastWork";
import { PRIORITIES, SEVERITIES } from "./labels";

const NOBODY = "nobody"; // the select can't hold an empty value

interface Props {
    project: Project;
    /** Leave out to report a new one. */
    bug?: BugReport;
    onSubmit: (bug: BugReport) => void;
    onClose: () => void;
}

export default function BugFormModal({ project, bug, onSubmit, onClose }: Props) {
    const { currentUser, allMembers } = useAuth();
    const { bugs } = useWorkspace();
    // Only people who can open the project can be given its bugs.
    const people = allMembers.filter((m) => project.memberIds.includes(m.id));
    // Bugs reported before, and the notes that may already hold the answer.
    const past = useMemo(
        () => [...bugsAsPast(bugs, project.id), ...notesAsPast(project.entries, project.id)],
        [bugs, project.id, project.entries]
    );
    const [title, setTitle] = useState(bug?.title ?? "");
    const [area, setArea] = useState(bug?.module ?? "");
    const [description, setDescription] = useState(bug?.description ?? "");
    const [severity, setSeverity] = useState<BugSeverity>(bug?.severity ?? "medium");
    const [priority, setPriority] = useState<BugPriority>(bug?.priority ?? "normal");
    const [assigneeId, setAssigneeId] = useState(bug?.assigneeId ?? NOBODY);
    const [steps, setSteps] = useState(bug?.stepsToReproduce ?? "");
    const [expected, setExpected] = useState(bug?.expectedBehavior ?? "");
    const [actual, setActual] = useState(bug?.actualBehavior ?? "");
    const [picture, setPicture] = useState(bug?.screenshotNote ?? "");
    const optional = <span className="text-muted-foreground font-normal">(optional)</span>;

    const submit = () => {
        const now = new Date();
        onSubmit({
            id: bug?.id ?? crypto.randomUUID(), projectId: project.id, status: bug?.status ?? "open",
            reportedById: bug?.reportedById ?? currentUser!.id, timestamp: bug?.timestamp ?? now, updatedAt: now,
            title: title.trim(), module: area.trim(), description: description.trim(), severity, priority,
            assigneeId: assigneeId === NOBODY ? undefined : assigneeId,
            stepsToReproduce: steps.trim() || undefined, expectedBehavior: expected.trim() || undefined,
            actualBehavior: actual.trim() || undefined, screenshotNote: picture.trim() || undefined,
        });
    };

    return (
        <FormModal
            title={bug ? "Edit issue" : "Report an issue"} text={`Something that doesn't work in ${project.name}.`} action={bug ? "Save" : "Report issue"}
            disabled={!title.trim() || !area.trim() || !description.trim()} onSubmit={submit} onClose={onClose}
        >
            <div className="space-y-2">
                <Label htmlFor="bug-title">What is broken?</Label>
                <Input id="bug-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="e.g. The pay button does nothing" />
            </div>
            <div className="space-y-2">
                <Label htmlFor="bug-area">Where is it?</Label>
                <Input id="bug-area" value={area} onChange={(e) => setArea(e.target.value)} maxLength={120} placeholder="e.g. Checkout page" />
            </div>
            <div className="space-y-2">
                <Label htmlFor="bug-description">What happens?</Label>
                <Textarea id="bug-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            </div>
            <SeenBefore draft={{ title, area, text: description }} past={past} excludeId={bug?.id} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="bug-severity">How bad is it?</Label>
                    <Select value={severity} onValueChange={(v) => setSeverity(v as BugSeverity)}>
                        <SelectTrigger id="bug-severity"><SelectValue /></SelectTrigger>
                        <SelectContent>{Object.entries(SEVERITIES).map(([id, s]) => <SelectItem key={id} value={id}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="bug-priority">When to fix it?</Label>
                    <Select value={priority} onValueChange={(v) => setPriority(v as BugPriority)}>
                        <SelectTrigger id="bug-priority"><SelectValue /></SelectTrigger>
                        <SelectContent>{Object.entries(PRIORITIES).map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="bug-assignee">Who fixes it?</Label>
                    <Select value={assigneeId} onValueChange={setAssigneeId}>
                        <SelectTrigger id="bug-assignee"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NOBODY}>Nobody yet</SelectItem>
                            {people.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="bug-steps">How to see it {optional}</Label>
                <Textarea id="bug-steps" value={steps} onChange={(e) => setSteps(e.target.value)} rows={3} placeholder={"1. Open the cart\n2. Press Pay"} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="bug-expected">What should happen? {optional}</Label>
                    <Textarea id="bug-expected" value={expected} onChange={(e) => setExpected(e.target.value)} rows={2} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="bug-actual">What happens instead? {optional}</Label>
                    <Textarea id="bug-actual" value={actual} onChange={(e) => setActual(e.target.value)} rows={2} />
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="bug-picture">Link to a screenshot or video {optional}</Label>
                <Input id="bug-picture" value={picture} onChange={(e) => setPicture(e.target.value)} placeholder="Paste a Google Drive link" />
            </div>
        </FormModal>
    );
}
