import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Project, Task } from "@/data/mockData";
import { assignmentEmail, gmailUrl, mailAppUrl } from "./assignmentEmail";

const NOBODY = "nobody"; // the select can't hold an empty value

/** Gives the task to someone and opens a ready-written email to tell them. */
export default function AssignPanel({ task, project }: { task: Task; project: Project }) {
    const { currentUser, allMembers, everyone } = useAuth();
    const { editTask, canManage } = useWorkspace();
    const [personId, setPersonId] = useState(task.assigneeId ?? NOBODY);
    const [dueDate, setDueDate] = useState(task.dueDate ?? "");

    // Follow along when a colleague changes it.
    useEffect(() => { setPersonId(task.assigneeId ?? NOBODY); }, [task.assigneeId]);
    useEffect(() => { setDueDate(task.dueDate ?? ""); }, [task.dueDate]);

    if (!currentUser) return null;

    const people = allMembers.filter((m) => project.memberIds.includes(m.id) || m.id === currentUser.id);
    // Whoever has the task now may be off the project. Keep showing their name.
    const holder = everyone.find((m) => m.id === task.assigneeId);
    const holderIsGone = holder !== undefined && !people.includes(holder);

    const person = people.find((m) => m.id === personId);
    const newPerson = personId !== (task.assigneeId ?? NOBODY);
    const changed = newPerson || dueDate !== (task.dueDate ?? "");
    const canEmail = person !== undefined && person.id !== currentUser.id;
    const email = canEmail && assignmentEmail(
        { ...task, dueDate: dueDate || undefined }, project, person, currentUser, `${window.location.origin}/tasks/${task.id}`
    );
    const verb = newPerson ? "Assign" : "Save";

    const save = async (): Promise<boolean> => {
        if (!changed) return true;
        const saved = await editTask(task.id, { assigneeId: person?.id ?? (newPerson ? undefined : task.assigneeId), dueDate: dueDate || undefined });
        if (saved) toast.success(newPerson ? (person ? `${person.name} has this task now.` : "Nobody has this task now.") : "Saved.");
        return saved;
    };

    const openGmail = async () => {
        if (!email) return;
        // Browsers only allow a new tab during the click itself, so open it
        // before saving and send it to Gmail afterwards.
        const tab = window.open("", "_blank");
        if (tab) tab.opener = null;
        if (!(await save())) {
            tab?.close();
        } else if (tab) {
            tab.location.href = gmailUrl(email);
        } else {
            toast("Your browser stopped Gmail from opening.", {
                action: { label: "Open Gmail", onClick: () => window.open(gmailUrl(email), "_blank", "noopener") },
            });
        }
    };

    const openMailApp = async () => {
        if (email && (await save())) window.location.href = mailAppUrl(email);
    };

    return (
        <section className="rounded-2xl border-2 border-primary/40 bg-card/70 p-5 space-y-4">
            <h2 className="font-semibold text-foreground">Give it to someone</h2>

            <div className="space-y-2">
                <Label htmlFor="assign-person">Person</Label>
                <Select value={personId} onValueChange={setPersonId}>
                    <SelectTrigger id="assign-person"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NOBODY}>Nobody yet</SelectItem>
                        {people.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}{m.id === currentUser.id && " (you)"}</SelectItem>)}
                        {holderIsGone && <SelectItem value={holder.id} disabled>{holder.name}</SelectItem>}
                    </SelectContent>
                </Select>
                {holderIsGone && personId === holder.id && (
                    <p className="text-xs text-destructive">{holder.name} is not on this project any more. Please choose someone else.</p>
                )}
                <p className="text-xs text-muted-foreground">
                    Only people on this project are listed.{" "}
                    {!canManage(project) ? "The project lead can add more." : <Link to={`/projects/${project.id}`} className="underline underline-offset-2">Add people on the project page</Link>}
                </p>
            </div>

            <div className="space-y-2">
                <Label htmlFor="assign-due">Due</Label>
                <Input id="assign-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>

            {email && (
                <div className="space-y-2">
                    <p className="text-sm font-medium">Email that opens in Gmail</p>
                    <div className="rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground max-h-56 overflow-y-auto">
                        <p className="break-words">To: <span className="text-foreground">{email.to}</span></p>
                        <p className="break-words font-medium text-foreground mt-1">{email.subject}</p>
                        <p className="whitespace-pre-wrap break-words mt-2">{email.body}</p>
                    </div>
                </div>
            )}

            {email ? (
                <div className="space-y-2">
                    <Button className="w-full gap-2" onClick={openGmail}>
                        <Mail className="h-4 w-4" /> {changed ? `${verb} and open Gmail` : "Open the email in Gmail"}
                    </Button>
                    <p className="text-xs text-muted-foreground">DevLog doesn't send it for you. Press Send in Gmail to tell {person!.name.split(" ")[0]}.</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <button onClick={openMailApp} className="underline underline-offset-2 hover:text-foreground">Use another mail app</button>
                        {changed && <button onClick={save} className="underline underline-offset-2 hover:text-foreground">{verb} without an email</button>}
                    </div>
                </div>
            ) : (
                <Button className="w-full" onClick={save} disabled={!changed}>
                    {newPerson && person ? "Give it to me" : "Save"}
                </Button>
            )}
        </section>
    );
}
