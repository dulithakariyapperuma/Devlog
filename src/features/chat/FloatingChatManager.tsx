import { Users } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useChat } from "@/features/chat/ChatContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import { avatarColor } from "@/lib/avatar";
import ChatWindow from "./ChatWindow";

/** Project chats kept in a small window while someone moves around the app. */
export default function FloatingChatManager() {
    const { projects } = useWorkspace();
    const { currentUser, allMembers, online } = useAuth();
    const { groupChats, closeGroupChat, toggleMinimizeGroup, sendGroupMessage, loadOlderGroup } = useChat();
    const { everyone } = useAuth();

    if (!currentUser) return null;

    const onlineOthers = allMembers.filter((m) => m.id !== currentUser.id && online.includes(m.id));
    const openGroups = Object.values(groupChats).filter((gc) => gc.windowOpen);

    return (
        <div
            className="fixed bottom-16 md:bottom-0 right-4 md:right-6 z-50 flex flex-col items-end gap-0"
            style={{ pointerEvents: "none" }}
        >
            <div className="flex items-end gap-3 mb-0 flex-wrap-reverse justify-end" style={{ pointerEvents: "all" }}>
                {openGroups.map((gc) => {
                    const project = projects.find((p) => p.id === gc.projectId);
                    if (!project) return null;
                    return (
                        <ChatWindow
                            key={`group-${gc.projectId}`}
                            title={project.name}
                            subtitle="Project chat"
                            avatarText={<Users className="h-3.5 w-3.5 text-white" />}
                            avatarColor={avatarColor(project.id)}
                            messages={gc.messages}
                            allMembers={everyone}
                            currentUserId={currentUser.id}
                            minimized={gc.minimized}
                            onSend={(text) => sendGroupMessage(gc.projectId, text)}
                            onShowOlder={gc.hasOlder ? () => loadOlderGroup(gc.projectId) : undefined}
                            onMinimize={() => toggleMinimizeGroup(gc.projectId)}
                            onClose={() => closeGroupChat(gc.projectId)}
                        />
                    );
                })}
            </div>

            {/* Who is about. Talking happens on the project, so these don't open a chat. */}
            {onlineOthers.length > 0 && (
                <div
                    className="hidden md:flex glass-card rounded-t-2xl px-4 py-2.5 items-center gap-2.5 border border-border/50 border-b-0 shadow-xl"
                    style={{ pointerEvents: "all" }}
                >
                    <span className="text-[10px] font-medium text-muted-foreground shrink-0">Online</span>
                    <div className="flex items-center gap-1.5">
                        {onlineOthers.map((m) => (
                            <span
                                key={m.id}
                                title={`${m.name} is online`}
                                className={`relative h-8 w-8 rounded-full bg-gradient-to-br ${avatarColor(m.id)} flex items-center justify-center text-[9px] font-bold text-white shadow-md`}
                            >
                                {m.avatar}
                                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-card" />
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
