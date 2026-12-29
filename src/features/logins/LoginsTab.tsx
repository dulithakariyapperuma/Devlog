import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, ExternalLink, History, KeyRound, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import EmptyState from "@/components/EmptyState";
import PersonAvatar from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Login, LoginSecret, Project } from "@/data/mockData";
import AddDeviceModal from "@/features/account/AddDeviceModal";
import { useAuth } from "@/features/auth/AuthContext";
import { messageOf } from "@/lib/errors";
import { LOGIN_KINDS, changeText, isDueSoon } from "./access";
import LoginFormModal from "./LoginFormModal";
import LoginHistoryModal from "./LoginHistoryModal";
import LoginPeopleModal from "./LoginPeopleModal";
import OpenLoginModal from "./OpenLoginModal";

type Showing = { login: Login; what: "open" | "people" | "history" | "delete" } | { login: Login; what: "edit"; secret: LoginSecret };

/** Asks for two-step sign-in first, because the database won't open a login without it. */
export function TwoStepNeeded() {
    const [adding, setAdding] = useState(false);
    return (
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-5">
            <div className="flex items-start gap-3 min-w-0">
                <ShieldCheck className="h-5 w-5 mt-0.5 shrink-0 text-primary" />
                <div className="min-w-0">
                    <h2 className="font-semibold text-foreground">Protect your account first</h2>
                    <p className="text-sm text-muted-foreground mt-0.5">To add and open logins, turn on two-step sign-in. It takes about two minutes and a phone.</p>
                </div>
            </div>
            <Button onClick={() => setAdding(true)}>Turn it on</Button>
            {adding && <AddDeviceModal onClose={() => setAdding(false)} />}
        </section>
    );
}

/** The project's saved logins. "?login=ID" points at one of them. */
export default function LoginsTab({ project, onAdd }: { project: Project; onAdd: () => void }) {
    const { currentUser, everyone, hasTwoStep } = useAuth();
    const { logins, canManage, canOpen, openLogin, setLoginPeople, askForLogin, deleteLogin } = useWorkspace();
    const [params] = useSearchParams();
    const [showing, setShowing] = useState<Showing | null>(null);
    const [asked, setAsked] = useState<string[]>([]);
    const pointed = useRef<HTMLLIElement>(null);
    const pointedId = params.get("login");
    useEffect(() => { pointed.current?.scrollIntoView({ block: "center" }); }, [pointedId]);

    const mine = logins.filter((l) => l.projectId === project.id);
    const manages = canManage(project);
    const close = () => setShowing(null);

    const tell = (work: Promise<unknown>, message: string) =>
        work.then(() => { toast.success(message); return true; }).catch((e) => { toast.error(messageOf(e)); return false; });

    const edit = async (login: Login) => {
        try {
            setShowing({ login, what: "edit", secret: await openLogin(login) });
        } catch (e) {
            toast.error(messageOf(e));
        }
    };

    const newButton = <Button className="gap-2" onClick={onAdd} disabled={!hasTwoStep}><Plus className="h-4 w-4" /> Add a login</Button>;

    const mainButton = (login: Login): ReactNode => {
        if (canOpen(login)) return <Button size="sm" className="gap-2" disabled={!hasTwoStep} onClick={() => setShowing({ login, what: "open" })}><KeyRound className="h-4 w-4" /> Open</Button>;
        if (manages) return (
            <Button size="sm" variant="outline" disabled={!hasTwoStep}
                onClick={() => tell(setLoginPeople(login, login.forEveryone, [...login.personIds, currentUser!.id]), "You're on the list now. The history shows it.")}>
                Add me to the list
            </Button>
        );
        return (
            <Button size="sm" variant="outline" disabled={asked.includes(login.id)}
                onClick={async () => { if (await tell(askForLogin(login), "The project lead gets a notification.")) setAsked((ids) => [...ids, login.id]); }}>
                {asked.includes(login.id) ? "Asked" : "Ask for access"}
            </Button>
        );
    };

    return (
        <>
            {!hasTwoStep && <TwoStepNeeded />}
            {mine.length === 0 ? (
                <EmptyState icon={KeyRound} title="No logins yet" text="Keep the project's usernames, passwords and keys here instead of in chats and documents. They are encrypted, and you choose who can open each one.">
                    {newButton}
                </EmptyState>
            ) : (
                <>
                    <div className="flex justify-end mb-4">{newButton}</div>
                    <ul className="space-y-3">
                        {mine.map((login) => {
                            const kind = LOGIN_KINDS[login.kind];
                            const people = everyone.filter((m) => login.personIds.includes(m.id));
                            const opens = canOpen(login);
                            const isPointed = login.id === pointedId;
                            return (
                                <li key={login.id} ref={isPointed ? pointed : undefined} className={`glass-card rounded-2xl p-5 ${isPointed ? "ring-2 ring-primary/60" : ""}`}>
                                    <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                                        <div className="flex-1 min-w-[12rem]">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="font-semibold text-foreground break-words min-w-0">{login.name}</h2>
                                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${kind.className}`}>{kind.label}</span>
                                            </div>
                                            {login.url && (
                                                <a href={login.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm text-primary hover:underline underline-offset-2">
                                                    <span className="truncate">{login.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span> <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                                </a>
                                            )}
                                            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                {login.forEveryone ? <><Users className="h-4 w-4" /> Everyone on this project can open it</>
                                                    : people.length === 0 ? "Nobody can open it now. The project lead can choose someone."
                                                        : <><span className="flex -space-x-1.5">{people.slice(0, 5).map((m) => <PersonAvatar key={m.id} person={m} className="ring-2 ring-card" />)}</span>
                                                            <span>{people.length === 1 ? `Only ${people[0].name} can open it` : `${people.length} people can open it`}</span></>}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {mainButton(login)}
                                            {(opens || manages) && (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground" aria-label={`Options for ${login.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        {opens && hasTwoStep && <DropdownMenuItem onSelect={() => edit(login)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>}
                                                        {manages && hasTwoStep && <DropdownMenuItem onSelect={() => setShowing({ login, what: "people" })}><Users className="h-4 w-4 mr-2" /> Choose who can open it</DropdownMenuItem>}
                                                        <DropdownMenuItem onSelect={() => setShowing({ login, what: "history" })}><History className="h-4 w-4 mr-2" /> History</DropdownMenuItem>
                                                        {(manages || login.createdById === currentUser?.id) && (
                                                            <DropdownMenuItem onSelect={() => setShowing({ login, what: "delete" })} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            )}
                                        </div>
                                    </div>
                                    {isDueSoon(login) && (
                                        <p className="mt-3 flex items-start gap-2 rounded-lg status-in-progress px-3 py-2 text-sm"><Clock className="h-4 w-4 mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{changeText(login)}{login.changeReason && " Please change it."}</span></p>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}

            {showing?.what === "open" && <OpenLoginModal login={showing.login} onClose={close} />}
            {showing?.what === "edit" && <LoginFormModal project={project} login={showing.login} secret={showing.secret} onClose={close} onSaved={() => toast.success("Saved.")} />}
            {showing?.what === "people" && <LoginPeopleModal project={project} login={showing.login} onClose={close} />}
            {showing?.what === "history" && <LoginHistoryModal login={showing.login} onClose={close} />}
            <ConfirmDelete
                open={showing?.what === "delete"} onOpenChange={(open) => { if (!open) close(); }}
                title={`Delete ${showing?.login.name}?`} text="The username and password are gone for everyone. This can't be undone. The account itself is not touched."
                onConfirm={() => { if (showing) deleteLogin(showing.login.id); }}
            />
        </>
    );
}
