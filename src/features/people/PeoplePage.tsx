import { useState } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, MessageCircle, MoreHorizontal, Pencil, ShieldCheck, ShieldOff, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import FilterChips from "@/components/FilterChips";
import PersonAvatar from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { TeamMember } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { resetTwoStep } from "@/features/auth/officeService";
import { useChat } from "@/features/chat/ChatContext";
import { usePageTitle } from "@/hooks/use-page-title";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import RemovePersonModal from "./RemovePersonModal";

/** Everyone in the office, and the projects you share with them. */
export default function PeoplePage() {
    const { currentUser, office, allMembers, online, hasTwoStep, setAdmin } = useAuth();
    const { openDM } = useChat();
    const { projects, teams } = useWorkspace();
    const [teamId, setTeamId] = useState("all");
    const [removing, setRemoving] = useState<TeamMember | null>(null);
    const [resetting, setResetting] = useState<TeamMember | null>(null);
    usePageTitle("People");

    const isAdmin = currentUser?.isAdmin === true;
    const team = teams.find((t) => t.id === teamId);
    const shown = allMembers.filter((m) => !team || team.personIds.includes(m.id));

    const tell = (work: Promise<unknown>, message: string) =>
        work.then(() => toast.success(message)).catch((e) => toast.error(messageOf(e)));

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">People</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        {allMembers.length} {allMembers.length === 1 ? "person" : "people"} in {office?.name}, {allMembers.filter((m) => online.includes(m.id)).length} online now
                    </p>
                </div>
                {isAdmin && <Button asChild className="gap-2"><Link to="/settings"><UserPlus className="h-4 w-4" /> Invite people</Link></Button>}
            </div>

            {teams.length > 0 && (
                <div className="mb-6"><FilterChips value={team ? teamId : "all"} onChange={setTeamId} options={[["all", "Everyone"], ...teams.map((t) => [t.id, t.name] as [string, string])]} /></div>
            )}

            <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {shown.map((member) => {
                    const isMe = member.id === currentUser?.id;
                    const isOnline = online.includes(member.id);
                    const shared = projects.filter((p) => p.memberIds.includes(member.id));
                    const theirTeams = teams.filter((t) => t.personIds.includes(member.id));
                    return (
                        <li key={member.id} className={`glass-card rounded-2xl p-5 flex flex-col ${isMe ? "ring-1 ring-primary/40" : ""}`}>
                            <div className="flex items-start gap-4">
                                <div className="relative shrink-0">
                                    <PersonAvatar person={member} className="h-12 w-12 rounded-2xl text-sm" />
                                    {isOnline && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-emerald-500" title="Online"><span className="sr-only">Online</span></span>}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h2 className="font-semibold text-foreground leading-snug break-words">{member.name}</h2>
                                    <p className="text-sm text-muted-foreground truncate">{member.role}</p>
                                    <a href={`mailto:${member.email}`} className="block text-xs text-muted-foreground truncate hover:text-primary hover:underline underline-offset-2">{member.email}</a>
                                    {(isMe || member.isAdmin || theirTeams.length > 0) && (
                                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                                            {isMe && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">You</span>}
                                            {member.isAdmin && <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">Office admin</span>}
                                            {theirTeams.map((t) => <span key={t.id} className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground max-w-full truncate">{t.name}</span>)}
                                        </div>
                                    )}
                                </div>
                                {isAdmin && !isMe && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 -mr-1.5 text-muted-foreground" aria-label={`Options for ${member.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem onSelect={() => tell(setAdmin(member.id, !member.isAdmin), member.isAdmin ? `${member.name} is not an admin any more.` : `${member.name} is an office admin now.`)}>
                                                <ShieldCheck className="h-4 w-4 mr-2" /> {member.isAdmin ? "Take admin role away" : "Make office admin"}
                                            </DropdownMenuItem>
                                            {isSupabaseConfigured && <DropdownMenuItem onSelect={() => setResetting(member)}><ShieldOff className="h-4 w-4 mr-2" /> Reset two-step sign-in</DropdownMenuItem>}
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem onSelect={() => setRemoving(member)} className="text-destructive"><UserMinus className="h-4 w-4 mr-2" /> Remove from the office</DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>

                            <div className="flex-1 mt-4 pt-4 border-t border-border/60">
                                <p className="text-xs font-semibold text-muted-foreground mb-2">{isMe || isAdmin ? "Projects" : "Projects you share"}</p>
                                {shared.length === 0
                                    ? <p className="text-sm text-muted-foreground">None yet</p>
                                    : (
                                        <ul className="space-y-1.5">
                                            {shared.slice(0, 5).map((p) => (
                                                <li key={p.id}>
                                                    <Link to={`/projects/${p.id}`} className="flex items-center gap-2 text-sm text-foreground hover:text-primary hover:underline underline-offset-2">
                                                        <FolderKanban className="h-4 w-4 shrink-0 text-primary" /> <span className="truncate">{p.name}</span>
                                                    </Link>
                                                </li>
                                            ))}
                                            {shared.length > 5 && <li className="text-xs text-muted-foreground">and {shared.length - 5} more</li>}
                                        </ul>
                                    )}
                            </div>

                            <div className="mt-4">
                                {isMe
                                    ? <Button asChild variant="outline" size="sm" className="gap-2"><Link to="/account"><Pencil className="h-4 w-4" /> Edit your account</Link></Button>
                                    : <Button variant="outline" size="sm" className="gap-2" onClick={() => openDM(member.id)}><MessageCircle className="h-4 w-4" /> Message</Button>}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {shown.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">Nobody is in this team yet.</p>}

            {removing && <RemovePersonModal person={removing} onClose={() => setRemoving(null)} />}
            <ConfirmDelete
                open={resetting !== null} onOpenChange={(open) => { if (!open) setResetting(null); }}
                title={`Reset two-step sign-in for ${resetting?.name}?`}
                text={hasTwoStep
                    ? "Do this only when they lost their phone, and only after you spoke to them. Their password alone is then enough to sign in, until they turn it on again."
                    : "You need two-step sign-in on your own account before you can do this. Turn it on from your account page."}
                action="Reset"
                onConfirm={() => { if (resetting) tell(resetTwoStep(resetting.id), `${resetting.name} can sign in with just their password now.`); }}
            />
        </>
    );
}
