import { useState } from "react";
import FormModal from "@/components/FormModal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Guide } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { linesToSteps } from "@/features/tasks/steps";

interface Props {
    projectId: string;
    /** Leave out to write a new guide. */
    guide?: Guide;
    /** What a new guide starts with, for example from a finished task. */
    start?: Pick<Guide, "title" | "details" | "steps">;
    onSubmit: (guide: Guide) => void;
    onClose: () => void;
}

export default function GuideFormModal({ projectId, guide, start = guide, onSubmit, onClose }: Props) {
    const { currentUser } = useAuth();
    const [title, setTitle] = useState(start?.title ?? "");
    const [steps, setSteps] = useState(start?.steps.join("\n") ?? "");
    const [details, setDetails] = useState(start?.details ?? "");
    const list = linesToSteps(steps);
    const tooMany = list.length > 200;

    return (
        <FormModal
            title={guide ? "Edit guide" : "New guide"} text="Steps you'll need again. Anyone on the project can start a task from them."
            action={guide ? "Save" : "Save guide"} disabled={!title.trim() || list.length === 0 || tooMany} onClose={onClose}
            onSubmit={() => onSubmit({
                id: guide?.id ?? crypto.randomUUID(), projectId, title: title.trim(), details: details.trim(), steps: list,
                createdById: guide?.createdById ?? currentUser?.id, createdAt: guide?.createdAt ?? new Date(),
            })}
        >
            <div className="space-y-2">
                <Label htmlFor="guide-title">Name</Label>
                <Input id="guide-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Release a new version" />
            </div>
            <div className="space-y-2">
                <Label htmlFor="guide-steps">Steps <span className="text-muted-foreground font-normal">(one on each line)</span></Label>
                <Textarea id="guide-steps" value={steps} onChange={(e) => setSteps(e.target.value)} rows={7} placeholder={"Raise the version number\nRun all tests\nBuild the app"} />
                {tooMany && <p className="text-xs text-destructive">A guide can have up to 200 steps.</p>}
            </div>
            <div className="space-y-2">
                <Label htmlFor="guide-details">Good to know <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Textarea id="guide-details" value={details} onChange={(e) => setDetails(e.target.value)} rows={2} placeholder="Anything the person should know first" />
                <p className="text-xs text-muted-foreground">Everyone on the project can read this. Passwords belong in Logins.</p>
            </div>
        </FormModal>
    );
}
