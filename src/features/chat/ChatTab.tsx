import { useEffect } from "react";
import { PictureInPicture2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/components/ui/button";
import type { Project } from "@/data/mockData";
import { useChat } from "./ChatContext";
import ChatThread from "./ChatThread";
import TeamChatLink from "./TeamChatLink";

/** The project's group chat. */
export default function ChatTab({ project }: { project: Project }) {
    const { currentUser, everyone } = useAuth();
    const { groupChats, loadGroupChat, openGroupChat, sendGroupMessage, loadOlderGroup } = useChat();

    // Load once per project, not each time its name or notes change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadGroupChat(project); }, [project.id, loadGroupChat]);

    if (!currentUser) return null;
    return (
        <div className="max-w-3xl space-y-4">
        <TeamChatLink project={project} />
        <section className="glass-card rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border/60">
                <p className="text-sm text-muted-foreground">Everyone on this project can read this. Passwords belong in Logins, not here.</p>
                <Button variant="ghost" size="sm" className="gap-2 shrink-0" aria-label="Keep the chat open in a window" onClick={() => openGroupChat(project)}>
                    <PictureInPicture2 className="h-4 w-4" /> <span className="hidden sm:inline">Keep open</span>
                </Button>
            </div>
            <ChatThread
                messages={groupChats[project.id]?.messages ?? []}
                allMembers={everyone}
                currentUserId={currentUser.id}
                onSend={(text) => sendGroupMessage(project.id, text)}
                onShowOlder={groupChats[project.id]?.hasOlder ? () => loadOlderGroup(project.id) : undefined}
                className="h-[50vh]"
            />
        </section>
        </div>
    );
}
