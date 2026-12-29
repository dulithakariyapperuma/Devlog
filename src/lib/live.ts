import type { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Calls back each time the database starts to send a channel's changes: a few
 * seconds after the page opens, after the connection was lost, and after someone
 * typed their two-step code. It doesn't send what changed before that moment, so
 * this is the time to load it.
 */
export function onLive(channel: RealtimeChannel, load: () => void): RealtimeChannel {
    return channel.on("system", {}, (message: { extension?: string; status?: string }) => {
        if (message.extension === "postgres_changes" && message.status === "ok") load();
    });
}
