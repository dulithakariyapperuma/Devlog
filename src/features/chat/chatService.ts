/**
 * chatService.ts
 * Project group chat and direct messages.
 */
import { done, loadAll } from "@/lib/db";
import { onLive } from "@/lib/live";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { ChatMessage } from "@/data/mockData";

type GroupRow = Database["public"]["Tables"]["chat_messages"]["Row"];
type DirectRow = Database["public"]["Tables"]["direct_messages"]["Row"];

const groupRowToMessage = (row: GroupRow): ChatMessage => ({
    id: row.id,
    authorId: row.author_id,
    text: row.text,
    timestamp: new Date(row.created_at),
});

const directRowToMessage = (row: DirectRow): ChatMessage => ({
    id: row.id,
    authorId: row.sender_id,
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

// ── Direct messages ──────────────────────────────────────────────────────────
// The database only ever returns messages the signed-in person sent or received.

/** The latest messages, or the ones before a moment in time. */
export async function getDirectMessages(otherId: string, before?: Date): Promise<MessagePage> {
    let query = supabase.from("direct_messages").select("*").or(`sender_id.eq.${otherId},recipient_id.eq.${otherId}`);
    if (before) query = query.lt("created_at", before.toISOString());
    const { data, error } = await query.order("created_at", { ascending: false }).limit(PAGE + 1);
    if (error) throw error;
    return toPage(data.map(directRowToMessage));
}

/** How many unread messages each person has sent me. */
export async function getUnreadCounts(myId: string): Promise<Record<string, number>> {
    const rows = await loadAll((from, to) => supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("recipient_id", myId)
        .is("read_at", null)
        .order("id").range(from, to));
    const counts: Record<string, number> = {};
    for (const { sender_id } of rows) counts[sender_id] = (counts[sender_id] ?? 0) + 1;
    return counts;
}

export const markRead = (senderId: string, myId: string): Promise<void> =>
    done(supabase
        .from("direct_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("sender_id", senderId)
        .eq("recipient_id", myId)
        .is("read_at", null));

export async function sendDirectMessage(senderId: string, recipientId: string, text: string): Promise<ChatMessage> {
    const { data, error } = await supabase
        .from("direct_messages")
        .insert({ sender_id: senderId, recipient_id: recipientId, text })
        .select()
        .single();
    if (error) throw error;
    return directRowToMessage(data);
}

export function subscribeToDirectMessages(myId: string, onMessage: (msg: ChatMessage) => void, load: () => void): () => void {
    return onInsert<DirectRow>("direct_messages", `recipient_id=eq.${myId}`, (row) =>
        onMessage(directRowToMessage(row)), load
    );
}
