import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import type { ChatMessage, Project } from "@/data/mockData";
import { useCatchUp } from "@/hooks/use-catch-up";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import * as chat from "@/features/chat/chatService";
import { useAuth } from "@/features/auth/AuthContext";

interface DMConversation {
    memberId: string;
    messages: ChatMessage[];
    hasOlder: boolean;
    minimized: boolean;
    unread: number;
}

interface GroupChatWindow {
    projectId: string;
    projectName: string;
    messages: ChatMessage[];
    hasOlder: boolean;
    /** False while the chat is only read on the project's Chat tab. */
    windowOpen: boolean;
    minimized: boolean;
}

interface ChatContextValue {
    dms: Record<string, DMConversation>;
    groupChats: Record<string, GroupChatWindow>;
    openDM: (memberId: string) => void;
    closeDM: (memberId: string) => void;
    toggleMinimizeDM: (memberId: string) => void;
    /** Answers whether it was sent. */
    sendDM: (memberId: string, text: string) => Promise<boolean>;
    loadOlderDM: (memberId: string) => Promise<void>;
    /** Loads a project's chat and keeps it up to date. */
    loadGroupChat: (project: Project) => void;
    /** Shows it in a small window that stays open on other pages. */
    openGroupChat: (project: Project) => void;
    closeGroupChat: (projectId: string) => void;
    toggleMinimizeGroup: (projectId: string) => void;
    /** Answers whether it was sent. */
    sendGroupMessage: (projectId: string, text: string) => Promise<boolean>;
    loadOlderGroup: (projectId: string) => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | null>(null);

const newMessage = (authorId: string, text: string): ChatMessage => ({
    id: crypto.randomUUID(), authorId, text, timestamp: new Date(),
});

/**
 * Adds messages without repeating any. The same message can arrive twice: once
 * as the reply to sending or loading, and once as a live update.
 */
function merge(current: ChatMessage[], incoming: ChatMessage[], withoutId?: string): ChatMessage[] {
    const byId = new Map(current.filter((m) => m.id !== withoutId).map((m) => [m.id, m]));
    for (const message of incoming) byId.set(message.id, message);
    return [...byId.values()].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
}

const showError = (what: string) => (error: unknown) => { toast.error(`${what} ${messageOf(error)}`); };

export function ChatProvider({ children }: { children: ReactNode }) {
    const { currentUser, everyone, refreshAccount } = useAuth();
    const myId = currentUser?.id ?? "";
    const [dms, setDMs] = useState<Record<string, DMConversation>>({});
    const [groupChats, setGroupChats] = useState<Record<string, GroupChatWindow>>({});

    // Lets live updates see the current windows and people.
    const dmsRef = useRef(dms);
    dmsRef.current = dms;
    const everyoneRef = useRef(everyone);
    everyoneRef.current = everyone;

    const patchDM = useCallback((memberId: string, change: (dm: DMConversation) => Partial<DMConversation>) => {
        setDMs((prev) => {
            const dm = prev[memberId] ?? { memberId, messages: [], hasOlder: false, minimized: true, unread: 0 };
            return { ...prev, [memberId]: { ...dm, ...change(dm) } };
        });
    }, []);

    const patchGroup = useCallback((projectId: string, change: (gc: GroupChatWindow) => Partial<GroupChatWindow>) => {
        setGroupChats((prev) =>
            prev[projectId] ? { ...prev, [projectId]: { ...prev[projectId], ...change(prev[projectId]) } } : prev
        );
    }, []);

    // ── Direct messages ─────────────────────────────────────────────────────────
    const loadDM = useCallback(async (memberId: string) => {
        const page = await chat.getDirectMessages(memberId);
        patchDM(memberId, (dm) => ({
            messages: merge(dm.messages, page.messages),
            // Older ones that were loaded before are still there.
            hasOlder: dm.messages.length > page.messages.length ? dm.hasOlder : page.hasOlder,
        }));
    }, [patchDM]);

    const loadOlderDM = async (memberId: string) => {
        try {
            const page = await chat.getDirectMessages(memberId, dms[memberId]?.messages[0]?.timestamp);
            patchDM(memberId, (dm) => ({ messages: merge(dm.messages, page.messages), hasOlder: page.hasOlder }));
        } catch (error) {
            showError("Couldn't load older messages.")(error);
        }
    };

    const openDM = useCallback((memberId: string) => {
        patchDM(memberId, () => ({ minimized: false, unread: 0 }));
        if (!isSupabaseConfigured) return;
        loadDM(memberId)
            .then(() => chat.markRead(memberId, myId))
            .catch(showError("Couldn't load this chat."));
    }, [patchDM, loadDM, myId]);

    const closeDM = (memberId: string) =>
        setDMs((prev) => { const n = { ...prev }; delete n[memberId]; return n; });

    const toggleMinimizeDM = (memberId: string) => {
        if (dms[memberId]?.minimized) openDM(memberId);
        else patchDM(memberId, () => ({ minimized: true }));
    };

    const catchUp = useCatchUp(() => {
        if (!isSupabaseConfigured || !myId) return;
        loadUnread();
        Object.values(dms).filter((dm) => !dm.minimized).forEach((dm) => openDM(dm.memberId));
        Object.keys(groupChats).forEach((id) => loadGroup(id));
    });

    // Show what arrived while away, then listen for new messages. They wait in a
    // minimized window with a count, so they never cover what someone is doing.
    const loadUnread = useCallback(() => {
        chat.getUnreadCounts(myId)
            .then((counts) => Object.entries(counts).forEach(([senderId, unread]) => patchDM(senderId, () => ({ unread }))))
            .catch(showError("Couldn't check for new messages."));
    }, [myId, patchDM]);

    useEffect(() => {
        if (!isSupabaseConfigured || !myId) return;
        loadUnread();

        return chat.subscribeToDirectMessages(myId, (msg) => {
            // The sender may have joined after this page was opened.
            if (!everyoneRef.current.some((m) => m.id === msg.authorId)) refreshAccount().catch(() => { /* shown after a reload */ });
            const reading = dmsRef.current[msg.authorId]?.minimized === false;
            patchDM(msg.authorId, (dm) => ({
                messages: merge(dm.messages, [msg]),
                unread: reading ? 0 : dm.unread + 1,
            }));
            if (reading) chat.markRead(msg.authorId, myId).catch(() => { /* tried again when next opened */ });
        }, catchUp);
    }, [myId, patchDM, refreshAccount, loadUnread, catchUp]);

    const sendDM = async (memberId: string, text: string) => {
        const draft = newMessage(myId, text);
        patchDM(memberId, (dm) => ({ messages: [...dm.messages, draft] }));
        if (!isSupabaseConfigured) return true;
        try {
            const saved = await chat.sendDirectMessage(myId, memberId, text);
            patchDM(memberId, (dm) => ({ messages: merge(dm.messages, [saved], draft.id) }));
            return true;
        } catch (error) {
            patchDM(memberId, (dm) => ({ messages: merge(dm.messages, [], draft.id) }));
            showError("Message not sent.")(error);
            return false;
        }
    };

    // ── Group chat ──────────────────────────────────────────────────────────────
    const loadGroup = useCallback((projectId: string) => {
        if (!isSupabaseConfigured) return;
        chat.getChatMessages(projectId)
            .then((page) => patchGroup(projectId, (gc) => ({
                messages: merge(gc.messages, page.messages),
                hasOlder: gc.messages.length > page.messages.length ? gc.hasOlder : page.hasOlder,
            })))
            .catch(showError("Couldn't load this chat."));
    }, [patchGroup]);

    const loadGroupChat = useCallback((project: Project) => {
        setGroupChats((prev) => prev[project.id] ? prev : {
            ...prev,
            [project.id]: { projectId: project.id, projectName: project.name, messages: [], hasOlder: false, windowOpen: false, minimized: false },
        });
        loadGroup(project.id);
    }, [loadGroup]);

    const loadOlderGroup = async (projectId: string) => {
        try {
            const page = await chat.getChatMessages(projectId, groupChats[projectId]?.messages[0]?.timestamp);
            patchGroup(projectId, (gc) => ({ messages: merge(gc.messages, page.messages), hasOlder: page.hasOlder }));
        } catch (error) {
            showError("Couldn't load older messages.")(error);
        }
    };

    const openGroupChat = useCallback((project: Project) => {
        loadGroupChat(project);
        patchGroup(project.id, () => ({ windowOpen: true, minimized: false }));
    }, [loadGroupChat, patchGroup]);

    const openProjectIds = Object.keys(groupChats).sort().join(",");
    useEffect(() => {
        if (!isSupabaseConfigured || !openProjectIds) return;
        const stops = openProjectIds.split(",").map((projectId) =>
            chat.subscribeToProjectChat(projectId, (msg) =>
                patchGroup(projectId, (gc) => ({ messages: merge(gc.messages, [msg]) })),
            () => loadGroup(projectId))
        );
        return () => stops.forEach((stop) => stop());
    }, [openProjectIds, patchGroup, loadGroup]);

    const closeGroupChat = (projectId: string) => patchGroup(projectId, () => ({ windowOpen: false }));

    const toggleMinimizeGroup = (projectId: string) =>
        patchGroup(projectId, (gc) => ({ minimized: !gc.minimized }));

    const sendGroupMessage = async (projectId: string, text: string) => {
        const draft = newMessage(myId, text);
        patchGroup(projectId, (gc) => ({ messages: [...gc.messages, draft] }));
        if (!isSupabaseConfigured) return true;
        try {
            const saved = await chat.sendChatMessage(projectId, myId, text);
            patchGroup(projectId, (gc) => ({ messages: merge(gc.messages, [saved], draft.id) }));
            return true;
        } catch (error) {
            patchGroup(projectId, (gc) => ({ messages: merge(gc.messages, [], draft.id) }));
            showError("Message not sent.")(error);
            return false;
        }
    };

    return (
        <ChatContext.Provider
            value={{
                dms, groupChats,
                openDM, closeDM, toggleMinimizeDM, sendDM, loadOlderDM,
                loadGroupChat, openGroupChat, closeGroupChat, toggleMinimizeGroup, sendGroupMessage, loadOlderGroup,
            }}
        >
            {children}
        </ChatContext.Provider>
    );
}

export function useChat() {
    const ctx = useContext(ChatContext);
    if (!ctx) throw new Error("useChat must be used inside ChatProvider");
    return ctx;
}
