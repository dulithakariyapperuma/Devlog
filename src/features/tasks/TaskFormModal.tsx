import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWorkspace } from "@/app/WorkspaceContext";
import type { Guide, Task } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { linesToSteps, newSteps } from "./steps";

interface Props {
    /** Leave out to create a new task. */
    task?: Task;
    projectId: string;
    /** A new task can start with the steps of a guide. */
    guide?: Guide;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (task: Task) => void;
}

export default function TaskFormModal({ task, projectId, guide, open, onOpenChange, onSubmit }: Props) {
    const { currentUser } = useAuth();
    const { guides } = useWorkspace();
    const choices = task ? [] : guides.filter((g) => g.projectId === projectId);
    const [title, setTitle] = useState("");
    const [details, setDetails] = useState("");
    const [steps, setSteps] = useState("");
    const [dueDate, setDueDate] = useState("");
    const [guideId, setGuideId] = useState("");

    const startFrom = (from?: Guide) => {
        setGuideId(from?.id ?? "");
        setTitle(from?.title ?? "");
        setDetails(from?.details ?? "");
        setSteps(from?.steps.join("\n") ?? "");
    };

    // Fill the form each time it opens, not when live updates arrive behind it.
    useEffect(() => {
        if (!open) return;
        startFrom(guide);
        if (task) { setTitle(task.title); setDetails(task.details); }
        setDueDate("");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        const text = { title: title.trim(), details: details.trim() };
        onSubmit(task ? { ...task, ...text } : {
            ...text,
            id: crypto.randomUUID(),
            projectId,
            status: "todo",
            dueDate: dueDate || undefined,
            createdById: currentUser?.id,
            createdAt: new Date(),
            steps: newSteps(linesToSteps(steps)),
            needs: [],
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
                    <DialogDescription>{task ? "Change the name or the details." : "You can give it to someone on the next screen."}</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {choices.length > 0 && (
                        <div className="space-y-2">
                            <Label htmlFor="task-guide">Start from a guide <span className="text-muted-foreground font-normal">(optional)</span></Label>
                            <Select value={guideId} onValueChange={(id) => startFrom(choices.find((g) => g.id === id))}>
                                <SelectTrigger id="task-guide"><SelectValue placeholder="Fill in the steps from a guide" /></SelectTrigger>
                                <SelectContent>{choices.map((g) => <SelectItem key={g.id} value={g.id}>{g.title}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                    )}
                    <div className="space-y-2">
                        <Label htmlFor="task-title">What needs doing?</Label>
                        <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Renew the SSL certificate" />
                    </div>
                    {!task && (
                        <div className="space-y-2">
                            <Label htmlFor="task-steps">Steps <span className="text-muted-foreground font-normal">(one on each line)</span></Label>
                            <Textarea
                                id="task-steps" value={steps} onChange={(e) => setSteps(e.target.value)} rows={5}
                                placeholder={"Download the new certificate\nUpload it in the hosting panel\nRestart the web server"}
                            />
                        </div>
                    )}
                    <div className="space-y-2">
                        <Label htmlFor="task-details">Details <span className="text-muted-foreground font-normal">(optional)</span></Label>
                        <Textarea id="task-details" value={details} onChange={(e) => setDetails(e.target.value)} rows={3} placeholder="Anything the person should know first" />
                        <p className="text-xs text-muted-foreground">Everyone on the project can read this. Passwords belong in Logins.</p>
                    </div>
                    {!task && (
                        <div className="space-y-2">
                            <Label htmlFor="task-due">Due <span className="text-muted-foreground font-normal">(optional)</span></Label>
                            <Input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="sm:w-48" />
                        </div>
                    )}
                    <div className="flex justify-end gap-3 pt-2">
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={!title.trim()}>{task ? "Save" : "Create task"}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
