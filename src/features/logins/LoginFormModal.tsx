import { useState } from "react";
import { addDays, addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import { Wand2 } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import FormModal from "@/components/FormModal";
import PasswordInput from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Login, LoginKind, LoginSecret, Project } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { cleanUrl } from "@/features/files/linkKind";
import { LOGIN_KINDS, makePassword } from "./access";
import WhoCanOpen from "./WhoCanOpen";

interface Props {
    project: Project;
    /** Leave both out to add a new login. */
    login?: Login;
    secret?: LoginSecret;
    onClose: () => void;
    onSaved?: (login: Login) => void;
}

const day = (date: Date) => format(date, "yyyy-MM-dd");
const optional = <span className="text-muted-foreground font-normal">(optional)</span>;

/** After a new password, a reminder of a month or longer comes again after the same number of days. */
function nextReminder(login: Login): string {
    if (!login.changeBy || login.changeReason) return "";
    const days = differenceInCalendarDays(parseISO(login.changeBy), login.passwordChangedAt);
    return days >= 28 ? day(addDays(new Date(), days)) : "";
}

export default function LoginFormModal({ project, login, secret, onClose, onSaved }: Props) {
    const { currentUser, allMembers } = useAuth();
    const { saveLogin } = useWorkspace();
    const [id] = useState(() => login?.id ?? crypto.randomUUID()); // the same when someone tries again
    const [name, setName] = useState(login?.name ?? "");
    const [kind, setKind] = useState<LoginKind>(login?.kind ?? "staging");
    const [address, setAddress] = useState(login?.url ?? "");
    const [username, setUsername] = useState(secret?.username ?? "");
    const [password, setPassword] = useState(secret?.password ?? "");
    const [notes, setNotes] = useState(secret?.notes ?? "");
    const [changeBy, setChangeBy] = useState(login?.changeBy ?? "");
    const [everyone, setEveryone] = useState(false);
    const [people, setPeople] = useState<string[]>([]);

    const url = address.trim() ? cleanUrl(address) : "";
    const typePassword = (value: string) => {
        setPassword(value);
        if (login?.changeBy && value !== secret?.password && changeBy === login.changeBy) setChangeBy(nextReminder(login));
    };

    const submit = async () => {
        const now = new Date();
        const saved: Login = {
            id,
            projectId: project.id,
            name: name.trim(),
            url: url ?? "",
            kind,
            forEveryone: login?.forEveryone ?? everyone,
            personIds: login?.personIds ?? (everyone ? [currentUser!.id] : [...people, currentUser!.id]),
            changeBy: changeBy || undefined,
            changeReason: login?.changeReason ?? "",
            passwordChangedAt: login?.passwordChangedAt ?? now,
            createdById: login?.createdById ?? currentUser!.id,
            createdAt: login?.createdAt ?? now,
        };
        await saveLogin(saved, { username: username.trim(), password, notes: notes.trim() });
        onSaved?.(saved);
    };

    return (
        <FormModal
            title={login ? "Edit login" : "Add a login"}
            text="The username, password and notes are encrypted. Only the people you choose can open them, and every opening is written down."
            action={login ? "Save" : "Add login"} disabled={!name.trim() || !password || url === null}
            onSubmit={submit} onClose={onClose}
        >
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem] gap-4">
                <div className="space-y-2 min-w-0">
                    <Label htmlFor="login-name">What is it for?</Label>
                    <Input id="login-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Client website admin" autoComplete="off" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="login-kind">Kind</Label>
                    <Select value={kind} onValueChange={(v) => setKind(v as LoginKind)}>
                        <SelectTrigger id="login-kind"><SelectValue /></SelectTrigger>
                        <SelectContent>{Object.entries(LOGIN_KINDS).map(([id, k]) => <SelectItem key={id} value={id}>{k.label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
            </div>
            <p className="text-xs text-muted-foreground !mt-2">{LOGIN_KINDS[kind].hint}. Everyone on the project sees the name and the address.</p>
            <div className="space-y-2">
                <Label htmlFor="login-url">Address {optional}</Label>
                <Input id="login-url" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Where you sign in, e.g. https://…" autoComplete="off" inputMode="url" />
                {url === null && <p className="text-xs text-destructive">This doesn't look like a web address.</p>}
            </div>
            <div className="space-y-2">
                <Label htmlFor="login-username">Username or email {optional}</Label>
                <Input id="login-username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" data-1p-ignore data-lpignore="true" />
            </div>
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="login-password">Password or key</Label>
                    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs text-primary" onClick={() => typePassword(makePassword())}><Wand2 className="h-3.5 w-3.5" /> Make a strong one</Button>
                </div>
                <PasswordInput id="login-password" value={password} onChange={(e) => typePassword(e.target.value)} autoComplete="new-password" data-1p-ignore data-lpignore="true" className="font-mono" />
                {login && <p className="text-xs text-muted-foreground">Change the password in {login.name} itself first. DevLog only remembers it.</p>}
            </div>
            <div className="space-y-2">
                <Label htmlFor="login-notes">Private notes {optional}</Label>
                <Textarea id="login-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} placeholder="Recovery codes, or anything only these people should know" />
            </div>
            <div className="space-y-2">
                <Label htmlFor="login-change">Change the password by {optional}</Label>
                <div className="flex flex-wrap items-center gap-2">
                    <Input id="login-change" type="date" value={changeBy} onChange={(e) => setChangeBy(e.target.value)} className="w-44" />
                    <Button type="button" variant="outline" size="sm" onClick={() => setChangeBy(day(addMonths(new Date(), 3)))}>In 3 months</Button>
                    {changeBy && <Button type="button" variant="ghost" size="sm" onClick={() => setChangeBy("")}>No reminder</Button>}
                </div>
                <p className="text-xs text-muted-foreground">The people who can open it see a reminder in My work two weeks before.</p>
            </div>
            {!login && (
                <WhoCanOpen
                    people={allMembers.filter((m) => project.memberIds.includes(m.id) || m.id === currentUser!.id)}
                    selected={people} everyone={everyone} onSelected={setPeople} onEveryone={setEveryone} lockedId={currentUser!.id}
                />
            )}
        </FormModal>
    );
}
