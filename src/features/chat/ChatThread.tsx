import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { format } from "date-fns";
import type { ChatMessage, TeamMember } from "@/data/mockData";
import { avatarColor } from "@/lib/avatar";

interface Props {
    messages: ChatMessage[];
    allMembers: TeamMember[];
    currentUserId: string;
    onSend: (text: string) => void;
    /** The height of the message list. */
    className?: string;
}

/** A conversation and the box to write in. */
export default function ChatThread({ messages, allMembers, currentUserId, onSend, className = "h-64" }: Props) {
    const [input, setInput] = useState("");
    const listRef = useRef<HTMLDivElement>(null);

    // Scroll only the list itself, so the page around it stays still.
    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
    }, [messages]);

    const handleSend = () => {
        const text = input.trim();
        if (!text) return;
        onSend(text);
        setInput("");
    };

    return (
        <>
            <div ref={listRef} className={`overflow-y-auto px-3 py-2 space-y-2 ${className}`}>
                {messages.length === 0 && (
                    <p className="text-center text-xs text-muted-foreground mt-8">No messages yet. Say hi! 👋</p>
                )}
                {messages.map((msg) => {
                    const isMe = msg.authorId === currentUserId;
                    const author = allMembers.find((m) => m.id === msg.authorId);
                    const authorColor = avatarColor(msg.authorId);
                    return (
                        <div key={msg.id} className={`flex items-end gap-1.5 ${isMe ? "flex-row-reverse" : ""}`}>
                            {!isMe && (
                                <div className={`h-5 w-5 rounded-full bg-gradient-to-br ${authorColor} flex items-center justify-center text-[8px] font-bold text-white shrink-0`}>
                                    {author?.avatar ?? "?"}
                                </div>
                            )}
                            <div
                                className={`max-w-[80%] px-2.5 py-1.5 rounded-2xl text-xs leading-relaxed ${isMe
                                        ? "bg-primary text-primary-foreground rounded-br-sm"
                                        : "bg-muted text-foreground rounded-bl-sm"
                                    }`}
                            >
                                {!isMe && <p className="text-[9px] font-semibold mb-0.5 opacity-60">{author?.name?.split(" ")[0]}</p>}
                                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                                <p className={`text-[9px] mt-0.5 ${isMe ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                                    {format(msg.timestamp, "h:mm a")}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Input */}
            <div className="flex items-center gap-2 px-3 py-2 border-t border-border/50">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                    placeholder="Message…"
                    aria-label="Message"
                    className="flex-1 text-xs bg-muted/50 rounded-full px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/30 text-foreground placeholder:text-muted-foreground"
                />
                <button
                    onClick={handleSend}
                    disabled={!input.trim()}
                    aria-label="Send"
                    className="h-7 w-7 rounded-full bg-primary flex items-center justify-center disabled:opacity-30 hover:bg-primary/90 transition-colors"
                >
                    <Send className="h-3 w-3 text-primary-foreground" />
                </button>
            </div>
        </>
    );
}
