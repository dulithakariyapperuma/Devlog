/**
 * notificationService.ts
 * The database writes notifications by itself when work changes hands. The app
 * only reads them and marks them as read.
 */
import { done } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Notification } from "@/data/mockData";

/** The latest ones, newest first. */
export async function getNotifications(): Promise<Notification[]> {
    const { data, error } = await supabase
        .from("notifications")
        .select("id, kind, actor_id, project_id, item_id, title, created_at, read_at")
        .order("created_at", { ascending: false })
        .limit(50);
    if (error) throw error;
    return data.map((row) => ({
        id: row.id,
        kind: row.kind,
        actorId: row.actor_id ?? undefined,
        projectId: row.project_id ?? undefined,
        itemId: row.item_id ?? undefined,
        title: row.title,
        at: new Date(row.created_at),
        read: row.read_at !== null,
    }));
}

export const markRead = (ids: string[]): Promise<void> =>
    done(supabase.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids));
