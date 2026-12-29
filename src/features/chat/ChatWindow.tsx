import type { ReactNode } from "react";
import { X, Minus } from "lucide-react";
import type { ChatMessage, TeamMember } from "@/data/mockData";
import ChatThread from "./ChatThread";

interface Props {
    title: string;
    subtitle?: string;
    avatarText: ReactNode;
    avatarColor: string;
    messages: ChatMessage[];
    allMembers: TeamMember[];
    currentUserId: string;
    minimized: boolean;
    unread?: number;
    onSend: (text: string) => Promise<boolean>;
    onShowOlder?: () => void;
    onMinimize: () => void;
    onClose: () => void;
}

export default function ChatWindow({
    title, subtitle, avatarText, avatarColor,
    messages, allMembers, currentUserId,
    minimized, unread = 0, onSend, onShowOlder, onMinimize, onClose,
}: Props) {
    return (
        <div
            className="w-72 flex flex-col rounded-t-2xl overflow-hidden shadow-2xl border border-border/50"
            style={{ background: "hsl(var(--card))" }}
        >
            {/* Header */}
            <div
                className={`flex items-center gap-2.5 px-3 py-2.5 bg-gradient-to-r ${avatarColor} cursor-pointer`}
                onClick={onMinimize}
            >
                <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                    {avatarText}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{title}</p>
                    {subtitle && <p className="text-[10px] text-white/90 truncate">{subtitle}</p>}
                </div>
                {unread > 0 && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-red-600 shrink-0">
                        {unread} new
                    </span>
                )}
                <button aria-label={minimized ? "Open chat" : "Make smaller"} onClick={(e) => { e.stopPropagation(); onMinimize(); }} className="text-white/70 hover:text-white transition-colors">
                    <Minus className="h-3.5 w-3.5" />
                </button>
                <button aria-label="Close chat" onClick={(e) => { e.stopPropagation(); onClose(); }} className="text-white/70 hover:text-white transition-colors">
                    <X className="h-3.5 w-3.5" />
                </button>
            </div>

            {/* Body */}
            {!minimized && (
                <ChatThread messages={messages} allMembers={allMembers} currentUserId={currentUserId} onSend={onSend} onShowOlder={onShowOlder} />
            )}
        </div>
    );
}
