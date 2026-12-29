import { useAuth } from "@/features/auth/AuthContext";
import { useChat } from "@/features/chat/ChatContext";
import ChatWindow from "./ChatWindow";
import { useWorkspace } from "@/app/WorkspaceContext";
import { MessageCircle, Users } from "lucide-react";
import { avatarColor } from "@/lib/avatar";

/** Small chat windows that stay open while someone moves around the app. */
export default function FloatingChatManager() {
    const { projects } = useWorkspace();
    const { currentUser, allMembers, everyone, online } = useAuth();
    const { dms, groupChats, openDM, closeDM, toggleMinimizeDM, sendDM, loadOlderDM, closeGroupChat, toggleMinimizeGroup, sendGroupMessage, loadOlderGroup } = useChat();

    if (!currentUser) return null;

    // Online members excluding self
    const onlineOthers = allMembers.filter((m) => m.id !== currentUser.id && online.includes(m.id));

    const openDMs = Object.values(dms);
    const openGroups = Object.values(groupChats).filter((gc) => gc.windowOpen);
    const totalWindows = openDMs.length + openGroups.length;

    return (
        <div
            className="fixed bottom-16 md:bottom-0 right-4 md:right-6 z-50 flex flex-col items-end gap-0"
            style={{ pointerEvents: "none" }}
        >
            {/* Chat windows row */}
            <div className="flex items-end gap-3 mb-0 flex-wrap-reverse justify-end" style={{ pointerEvents: "all" }}>
                {/* DM windows */}
                {openDMs.map((dm) => {
                    const member = everyone.find((m) => m.id === dm.memberId);
                    if (!member) return null;
                    const color = avatarColor(member.id);
                    return (
                        <ChatWindow
                            key={`dm-${dm.memberId}`}
                            title={member.name}
                            subtitle={member.role}
                            avatarText={member.avatar}
                            avatarColor={color}
                            messages={dm.messages}
                            allMembers={everyone}
                            currentUserId={currentUser.id}
                            minimized={dm.minimized}
                            unread={dm.unread}
                            onSend={(text) => sendDM(dm.memberId, text)}
                            onShowOlder={dm.hasOlder ? () => loadOlderDM(dm.memberId) : undefined}
                            onMinimize={() => toggleMinimizeDM(dm.memberId)}
                            onClose={() => closeDM(dm.memberId)}
                        />
                    );
                })}

                {/* Group chat windows */}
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

            {/* Online members bar */}
            {onlineOthers.length > 0 && (
                <div
                    className="hidden md:flex glass-card rounded-t-2xl px-4 py-2.5 items-center gap-2.5 border border-border/50 border-b-0 shadow-xl"
                    style={{ pointerEvents: "all" }}
                >
                    <MessageCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <div className="flex items-center gap-1.5">
                        {onlineOthers.map((m) => {
                            const color = avatarColor(m.id);
                            const isOpen = !!dms[m.id];
                            return (
                                <button
                                    key={m.id}
                                    onClick={() => openDM(m.id)}
                                    title={`Chat with ${m.name}`}
                                    aria-label={`Chat with ${m.name}`}
                                    className={`relative h-8 w-8 rounded-full bg-gradient-to-br ${color} flex items-center justify-center text-[9px] font-bold text-white hover:scale-110 transition-transform shadow-md ${isOpen ? "ring-2 ring-primary ring-offset-1" : ""}`}
                                >
                                    {m.avatar}
                                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-card" />
                                </button>
                            );
                        })}
                    </div>
                    {totalWindows > 0 && (
                        <span className="text-[10px] text-muted-foreground ml-1">{totalWindows} open</span>
                    )}
                </div>
            )}
        </div>
    );
}
