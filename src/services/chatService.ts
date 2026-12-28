/**
 * chatService.ts
 * Project group chat, direct messages and live updates.
 */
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

/** Calls back for each new row in a table. Returns a function that stops it. */
function onInsert<Row>(table: string, filter: string, callback: (row: Row) => void): () => void {
    const channel = supabase
        .channel(`${table}:${filter}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, (payload) =>
            callback(payload.new as Row)
        )
        .subscribe();
    return () => { supabase.removeChannel(channel); };
}

// ── Project group chat ───────────────────────────────────────────────────────

export async function getChatMessages(projectId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true });
    if (error) throw error;
    return data.map(groupRowToMessage);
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

export function subscribeToProjectChat(projectId: string, onMessage: (msg: ChatMessage) => void): () => void {
    return onInsert<GroupRow>("chat_messages", `project_id=eq.${projectId}`, (row) =>
        onMessage(groupRowToMessage(row))
    );
}

// ── Direct messages ──────────────────────────────────────────────────────────
// The database only ever returns messages the signed-in person sent or received.

export async function getDirectMessages(otherId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
        .from("direct_messages")
        .select("*")
        .or(`sender_id.eq.${otherId},recipient_id.eq.${otherId}`)
        .order("created_at", { ascending: true });
    if (error) throw error;
    return data.map(directRowToMessage);
}

/** How many unread messages each person has sent me. */
export async function getUnreadCounts(myId: string): Promise<Record<string, number>> {
    const { data, error } = await supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("recipient_id", myId)
        .is("read_at", null);
    if (error) throw error;
    const counts: Record<string, number> = {};
    for (const { sender_id } of data) counts[sender_id] = (counts[sender_id] ?? 0) + 1;
    return counts;
}

export async function markRead(senderId: string, myId: string): Promise<void> {
    const { error } = await supabase
        .from("direct_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("sender_id", senderId)
        .eq("recipient_id", myId)
        .is("read_at", null);
    if (error) throw error;
}

export async function sendDirectMessage(senderId: string, recipientId: string, text: string): Promise<ChatMessage> {
    const { data, error } = await supabase
        .from("direct_messages")
        .insert({ sender_id: senderId, recipient_id: recipientId, text })
        .select()
        .single();
    if (error) throw error;
    return directRowToMessage(data);
}

export function subscribeToDirectMessages(myId: string, onMessage: (msg: ChatMessage) => void): () => void {
    return onInsert<DirectRow>("direct_messages", `recipient_id=eq.${myId}`, (row) =>
        onMessage(directRowToMessage(row))
    );
}

// ── Live feed ────────────────────────────────────────────────────────────────

/** Calls back when anyone adds, edits or deletes an entry in the project. */
export function subscribeToProjectEntries(projectId: string, onChange: () => void): () => void {
    const channel = supabase
        .channel(`entries:${projectId}`)
        .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "solution_entries", filter: `project_id=eq.${projectId}` },
            onChange
        )
        .subscribe();
    return () => { supabase.removeChannel(channel); };
}
