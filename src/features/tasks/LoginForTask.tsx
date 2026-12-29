import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/app/WorkspaceContext";
import type { Login, Project, Task } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { canOpenLogin } from "@/features/logins/access";
import { messageOf } from "@/lib/errors";

/** A login that a task needs, and whether the person with the task can open it. */
export default function LoginForTask({ login, task, project }: { login: Login; task: Task; project: Project }) {
    const { currentUser, allMembers, hasTwoStep } = useAuth();
    const { projects, canManage, canOpen, setLoginPeople, askForLogin } = useWorkspace();
    const [busy, setBusy] = useState(false);
    const [asked, setAsked] = useState(false);

    const person = allMembers.find((m) => m.id === task.assigneeId);
    const isBlocked = person !== undefined && !canOpenLogin(login, person.id, projects);
    const isMe = person?.id === currentUser?.id;
    const linkStyle = "font-medium text-primary hover:underline underline-offset-2 disabled:opacity-50";

    const run = async (work: () => Promise<unknown>, message: string) => {
        setBusy(true);
        try {
            await work();
            toast.success(message);
            return true;
        } catch (e) {
            toast.error(messageOf(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Link to={`/projects/${project.id}/logins?login=${login.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors">
                <KeyRound className="h-4 w-4 shrink-0 text-primary" />
                <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">{login.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">{canOpen(login) ? "Login" : "Login, not open to you"}</span>
            </Link>
            {isBlocked && (
                <p className="pl-7 pb-1 text-xs text-muted-foreground">
                    {isMe ? "You can't open it yet. " : `${person.name} can't open it yet. `}
                    {canManage(project) ? (hasTwoStep
                        ? <button disabled={busy} className={linkStyle} onClick={() => run(() => setLoginPeople(login, login.forEveryone, [...login.personIds, person.id]), isMe ? "You're on the list now." : `${person.name} can open it now.`)}>{isMe ? "Add me to the list" : "Give access"}</button>
                        : "Turn on two-step sign-in to give access.")
                        : isMe ? <button disabled={busy || asked} className={linkStyle} onClick={async () => setAsked(await run(() => askForLogin(login), "The project lead gets a notification."))}>{asked ? "Asked" : "Ask for access"}</button>
                            : "The project lead can give access."}
                </p>
            )}
        </>
    );
}
