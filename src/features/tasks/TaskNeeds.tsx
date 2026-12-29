import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, NotebookPen, Plus, X } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Project, Task, TaskNeed } from "@/data/mockData";
import { LOGIN_KINDS } from "@/features/logins/access";
import LinkFormModal from "@/features/files/LinkFormModal";
import LinkIcon from "@/features/files/LinkIcon";
import LinkRow from "@/features/files/LinkRow";
import LoginForTask from "./LoginForTask";

/** The files, notes and logins someone needs to do this task. */
export default function TaskNeeds({ task, project }: { task: Task; project: Project }) {
    const { links, logins, addNeed, removeNeed, addLink } = useWorkspace();
    const [choosing, setChoosing] = useState(false);
    const [addingLink, setAddingLink] = useState(false);

    const freeLinks = links.filter((l) => l.projectId === project.id && !task.needs.some((n) => n.linkId === l.id));
    const freeLogins = logins.filter((l) => l.projectId === project.id && !task.needs.some((n) => n.loginId === l.id));
    const freeNotes = project.entries.filter((e) => !task.needs.some((n) => n.entryId === e.id));

    const choose = (target: Omit<TaskNeed, "id">) => {
        addNeed(task, target);
        setChoosing(false);
    };

    return (
        <>
            {task.needs.length === 0 && <p className="text-sm text-muted-foreground mb-3">Point to the files, notes and logins that help with this task.</p>}
            <ul className="space-y-1 mb-3">
                {task.needs.map((need) => {
                    const link = links.find((l) => l.id === need.linkId);
                    const note = project.entries.find((e) => e.id === need.entryId);
                    const login = logins.find((l) => l.id === need.loginId);
                    if (!link && !note && !login) return null;
                    return (
                        <li key={need.id} className="flex items-start gap-1">
                            <div className="flex-1 min-w-0">
                                {link ? <LinkRow link={link} /> : login ? <LoginForTask login={login} task={task} project={project} /> : (
                                    <Link to={`/projects/${project.id}/notes?note=${note!.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 hover:bg-primary/5 transition-colors">
                                        <NotebookPen className="h-4 w-4 shrink-0 text-primary" />
                                        <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">{note!.title}</span>
                                        <span className="text-xs text-muted-foreground shrink-0">Note</span>
                                    </Link>
                                )}
                            </div>
                            <Button
                                variant="ghost" size="icon" className="h-7 w-7 mt-1 text-muted-foreground"
                                aria-label={`Take ${login ? login.name : (link ?? note)!.title} off this task`} title="Take it off this task"
                                onClick={() => removeNeed(task, need.id)}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </li>
                    );
                })}
            </ul>

            <Popover open={choosing} onOpenChange={setChoosing}>
                <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2"><Plus className="h-4 w-4" /> Add a file, note or login</Button>
                </PopoverTrigger>
                <PopoverContent aria-label="Add a file, note or login" align="start" className="w-80 p-0">
                    <Command>
                        <CommandInput placeholder="Find in this project" />
                        <CommandList>
                            <CommandEmpty>Nothing found.</CommandEmpty>
                            <CommandGroup>
                                <CommandItem value="new link add" onSelect={() => { setChoosing(false); setAddingLink(true); }}>
                                    <Plus className="h-4 w-4 mr-2" /> New file or link
                                </CommandItem>
                            </CommandGroup>
                            {freeLinks.length > 0 && (
                                <CommandGroup heading="Files and links">
                                    {freeLinks.map((l) => (
                                        <CommandItem key={l.id} value={`${l.title} ${l.id}`} onSelect={() => choose({ linkId: l.id })}>
                                            <LinkIcon url={l.url} className="mr-2" /> <span className="truncate">{l.title}</span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            )}
                            {freeLogins.length > 0 && (
                                <CommandGroup heading="Logins">
                                    {freeLogins.map((l) => (
                                        <CommandItem key={l.id} value={`${l.name} ${l.id}`} onSelect={() => choose({ loginId: l.id })}>
                                            <KeyRound className="h-4 w-4 mr-2 text-primary" /> <span className="flex-1 truncate">{l.name}</span>
                                            <span className="text-xs text-muted-foreground">{LOGIN_KINDS[l.kind].label}</span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            )}
                            {freeNotes.length > 0 && (
                                <CommandGroup heading="Notes">
                                    {freeNotes.map((e) => (
                                        <CommandItem key={e.id} value={`${e.title} ${e.id}`} onSelect={() => choose({ entryId: e.id })}>
                                            <NotebookPen className="h-4 w-4 mr-2 text-primary" /> <span className="truncate">{e.title}</span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            )}
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            <LinkFormModal
                open={addingLink} onOpenChange={setAddingLink} projectId={project.id}
                onSubmit={(link) => { addLink(link); addNeed(task, { linkId: link.id }); }}
            />
        </>
    );
}
