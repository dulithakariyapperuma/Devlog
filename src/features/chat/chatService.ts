/**
 * chatService.ts
 * The group chat on each project.
 */
import { onLive } from "@/lib/live";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { ChatMessage } from "@/data/mockData";

type GroupRow = Database["public"]["Tables"]["chat_messages"]["Row"];

const groupRowToMessage = (row: GroupRow): ChatMessage => ({
    id: row.id,
    authorId: row.author_id,
    text: row.text,
    timestamp: new Date(row.created_at),
});

/** How many messages load at once. */
const PAGE = 60;

/** A part of a conversation, oldest message first. */
export interface MessagePage {
    messages: ChatMessage[];
    hasOlder: boolean;
}

const toPage = (newestFirst: ChatMessage[]): MessagePage => ({
    messages: newestFirst.slice(0, PAGE).reverse(),
    hasOlder: newestFirst.length > PAGE,
});

/** Calls back for each new row in a table, and "load" when it may have missed some. Returns a function that stops it. */
function onInsert<Row>(table: string, filter: string, callback: (row: Row) => void, load: () => void): () => void {
    const channel = supabase
        .channel(`${table}:${filter}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, (payload) =>
            callback(payload.new as Row)
        );
    onLive(channel, load).subscribe();
    return () => { supabase.removeChannel(channel); };
}

// ── Project group chat ───────────────────────────────────────────────────────

/** The latest messages, or the ones before a moment in time. */
export async function getChatMessages(projectId: string, before?: Date): Promise<MessagePage> {
    let query = supabase.from("chat_messages").select("*").eq("project_id", projectId);
    if (before) query = query.lt("created_at", before.toISOString());
    const { data, error } = await query.order("created_at", { ascending: false }).limit(PAGE + 1);
    if (error) throw error;
    return toPage(data.map(groupRowToMessage));
}

export async function sendChatMessage(projectId: string, authorId: string, text: string): Promise<ChatMessage> {
    const { data, error } = await supabase
        .from("chat_messages")
        .insert({ project_id: projectId, author_id: authorId, text })
        .select()
        .single();
    if (error) throw error;
    return groupRowToMessage(data);
}

export function subscribeToProjectChat(projectId: string, onMessage: (msg: ChatMessage) => void, load: () => void): () => void {
    return onInsert<GroupRow>("chat_messages", `project_id=eq.${projectId}`, (row) =>
        onMessage(groupRowToMessage(row)), load
    );
}
