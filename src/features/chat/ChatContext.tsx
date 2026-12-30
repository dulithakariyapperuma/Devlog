import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { toast } from "sonner";
import type { ChatMessage, Project } from "@/data/mockData";
import { useCatchUp } from "@/hooks/use-catch-up";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import * as chat from "@/features/chat/chatService";
import { useAuth } from "@/features/auth/AuthContext";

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
    groupChats: Record<string, GroupChatWindow>;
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

/**
 * Every chat here belongs to a project, so a message is always in front of the
 * people it concerns. There are no one-to-one chats: work that matters to the
 * project should be where the project can find it later.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
    const { currentUser } = useAuth();
    const myId = currentUser?.id ?? "";
    const [groupChats, setGroupChats] = useState<Record<string, GroupChatWindow>>({});

    const patchGroup = useCallback((projectId: string, change: (gc: GroupChatWindow) => Partial<GroupChatWindow>) => {
        setGroupChats((prev) =>
            prev[projectId] ? { ...prev, [projectId]: { ...prev[projectId], ...change(prev[projectId]) } } : prev
        );
    }, []);

    const loadGroup = useCallback((projectId: string) => {
        if (!isSupabaseConfigured) return;
        chat.getChatMessages(projectId)
            .then((page) => patchGroup(projectId, (gc) => ({
                messages: merge(gc.messages, page.messages),
                hasOlder: gc.messages.length > page.messages.length ? gc.hasOlder : page.hasOlder,
            })))
            .catch(showError("Couldn't load this chat."));
    }, [patchGroup]);

    useCatchUp(() => {
        if (!isSupabaseConfigured || !myId) return;
        Object.keys(groupChats).forEach((id) => loadGroup(id));
    });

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
                groupChats,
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
