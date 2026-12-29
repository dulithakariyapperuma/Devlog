import { useState } from "react";
import { format } from "date-fns";
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { Task } from "@/data/mockData";
import { STEP_LENGTH, linesToSteps } from "./steps";

/** A task's steps: tick them, change them, move them, add more. */
export default function StepList({ task }: { task: Task }) {
    const { everyone } = useAuth();
    const { addSteps, renameStep, tickStep, moveStep, deleteStep } = useWorkspace();
    const [adding, setAdding] = useState("");
    const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

    const add = (text: string) => {
        const steps = linesToSteps(text);
        if (steps.length > 0) addSteps(task, steps);
        setAdding("");
    };

    return (
        <>
            <ol className="space-y-1">
                {task.steps.map((step, i) => {
                    const who = everyone.find((m) => m.id === step.doneById);
                    if (editing?.id === step.id) {
                        return (
                            <li key={step.id}>
                                <form
                                    className="flex items-center gap-2 py-1"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        const text = editing.text.trim();
                                        if (text && text !== step.text) renameStep(task, step, text);
                                        setEditing(null);
                                    }}
                                >
                                    <Input
                                        autoFocus aria-label="Step" value={editing.text} maxLength={STEP_LENGTH}
                                        onChange={(e) => setEditing({ id: step.id, text: e.target.value })}
                                        onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }}
                                    />
                                    <Button type="submit" size="sm">Save</Button>
                                </form>
                            </li>
                        );
                    }
                    return (
                        <li key={step.id} className="flex items-start gap-3 py-1.5">
                            <Checkbox
                                id={`step-${step.id}`} className="mt-0.5 h-5 w-5" checked={step.done}
                                onCheckedChange={(v) => tickStep(task, step, v === true)}
                            />
                            <label htmlFor={`step-${step.id}`} className="flex-1 min-w-0 cursor-pointer">
                                <span className={`block text-sm break-words ${step.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{step.text}</span>
                                {step.done && step.doneAt && (
                                    <span className="block text-xs text-muted-foreground">
                                        {who?.name ?? "Someone"}, {format(step.doneAt, "d MMM, HH:mm")}
                                    </span>
                                )}
                            </label>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" aria-label={`Options for step ${i + 1}`}>
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                {/* Without this, closing the menu takes the cursor out of the edit box. */}
                                <DropdownMenuContent align="end" onCloseAutoFocus={(e) => e.preventDefault()}>
                                    <DropdownMenuItem onSelect={() => setEditing({ id: step.id, text: step.text })}><Pencil className="h-4 w-4 mr-2" /> Change text</DropdownMenuItem>
                                    <DropdownMenuItem disabled={i === 0} onSelect={() => moveStep(task, step, -1)}><ArrowUp className="h-4 w-4 mr-2" /> Move up</DropdownMenuItem>
                                    <DropdownMenuItem disabled={i === task.steps.length - 1} onSelect={() => moveStep(task, step, 1)}><ArrowDown className="h-4 w-4 mr-2" /> Move down</DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => deleteStep(task, step.id)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </li>
                    );
                })}
            </ol>
            <form className="flex items-center gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); add(adding); }}>
                <Input
                    aria-label="Add a step" value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add a step"
                    onPaste={(e) => {
                        // A pasted list becomes one step for each line.
                        const text = e.clipboardData.getData("text");
                        if (linesToSteps(text).length < 2) return;
                        e.preventDefault();
                        add(`${adding}${text}`);
                    }}
                />
                <Button type="submit" variant="outline" disabled={!adding.trim()}>Add</Button>
            </form>
        </>
    );
}
