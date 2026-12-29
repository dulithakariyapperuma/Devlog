import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { format, isSameDay, isToday } from "date-fns";
import type { ChatMessage, TeamMember } from "@/data/mockData";
import { avatarColor } from "@/lib/avatar";

interface Props {
    messages: ChatMessage[];
    allMembers: TeamMember[];
    currentUserId: string;
    /** Answers whether it was sent. */
    onSend: (text: string) => Promise<boolean>;
    /** Left out when there is nothing older. */
    onShowOlder?: () => void;
    /** The height of the message list. */
    className?: string;
}

/** A conversation and the box to write in. */
export default function ChatThread({ messages, allMembers, currentUserId, onSend, onShowOlder, className = "h-64" }: Props) {
    const [input, setInput] = useState("");
    const listRef = useRef<HTMLDivElement>(null);

    // Show a new message at the bottom. When older ones are added at the top, stay
    // at the message someone was reading. Only the list moves, not the page.
    const shown = useRef({ lastId: "", height: 0 });
    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const lastId = messages[messages.length - 1]?.id ?? "";
        if (lastId !== shown.current.lastId) list.scrollTop = list.scrollHeight;
        else list.scrollTop += list.scrollHeight - shown.current.height;
        shown.current = { lastId, height: list.scrollHeight };
    }, [messages]);

    const handleSend = async () => {
        const text = input.trim();
        if (!text) return;
        setInput("");
        // Give the words back when it didn't work, unless they typed something new.
        if (!(await onSend(text))) setInput((now) => now || text);
    };

    return (
        <>
            <div ref={listRef} className={`overflow-y-auto px-3 py-2 space-y-2 ${className}`}>
                {messages.length === 0 && (
                    <p className="text-center text-xs text-muted-foreground mt-8">No messages yet. Say hi! 👋</p>
                )}
                {onShowOlder && (
                    <div className="text-center">
                        <button onClick={onShowOlder} className="rounded-full px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10">Show older messages</button>
                    </div>
                )}
                {messages.map((msg, i) => {
                    const isMe = msg.authorId === currentUserId;
                    const author = allMembers.find((m) => m.id === msg.authorId);
                    const authorColor = avatarColor(msg.authorId);
                    const newDay = i === 0 || !isSameDay(messages[i - 1].timestamp, msg.timestamp);
                    return (
                        <Fragment key={msg.id}>
                        {newDay && <p className="text-center text-[11px] text-muted-foreground pt-2">{isToday(msg.timestamp) ? "Today" : format(msg.timestamp, "EEEE d MMMM yyyy")}</p>}
                        <div className={`flex items-end gap-1.5 ${isMe ? "flex-row-reverse" : ""}`}>
                            {!isMe && (
                                <div className={`h-5 w-5 rounded-full bg-gradient-to-br ${authorColor} flex items-center justify-center text-[8px] font-bold text-white shrink-0`}>
                                    {author?.avatar ?? "?"}
                                </div>
                            )}
                            <div
                                className={`max-w-[80%] px-3 py-1.5 rounded-2xl text-sm leading-relaxed ${isMe
                                        ? "bg-primary text-primary-foreground rounded-br-sm"
                                        : "bg-muted text-foreground rounded-bl-sm"
                                    }`}
                            >
                                {!isMe && <p className="text-[11px] font-semibold mb-0.5 opacity-80">{author?.name?.split(" ")[0]}</p>}
                                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                                <p className={`text-[10px] mt-0.5 ${isMe ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                                    {format(msg.timestamp, "h:mm a")}
                                </p>
                            </div>
                        </div>
                        </Fragment>
                    );
                })}
            </div>

            {/* Input */}
            <div className="flex items-center gap-2 px-3 py-2 border-t border-border/50">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={4000}
                    // While choosing a word in Sinhala, Tamil or Japanese, Enter picks the word.
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSend(); }}
                    placeholder="Message…"
                    aria-label="Message"
                    className="flex-1 min-w-0 text-sm bg-muted/50 rounded-full px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/30 text-foreground placeholder:text-muted-foreground"
                />
                <button
                    onClick={handleSend}
                    disabled={!input.trim()}
                    aria-label="Send"
                    className="h-8 w-8 shrink-0 rounded-full bg-primary flex items-center justify-center disabled:opacity-30 hover:bg-primary/90 transition-colors"
                >
                    <Send className="h-3 w-3 text-primary-foreground" />
                </button>
            </div>
        </>
    );
}
