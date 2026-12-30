/**
 * lockedService.ts
 * Locked notes, as they travel to and from the server.
 *
 * Everything here handles already-locked text. The PIN and the words only ever
 * exist in lock.ts and in the screen the person is looking at.
 */
import { done, loadAll } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { Locked } from "./lock";

type Row = Database["public"]["Tables"]["locked_notes"]["Row"];

/** A locked note as the app holds it: a title anyone could read, and a lump. */
export interface LockedNote extends Locked {
    id: string;
    projectId: string;
    authorId: string;
    title: string;
    createdAt: Date;
    updatedAt: Date;
}

const rowToNote = (row: Row): LockedNote => ({
    id: row.id,
    projectId: row.project_id,
    authorId: row.author_id,
    title: row.title,
    salt: row.salt,
    iv: row.iv,
    body: row.body,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
});

/** Mine only: the database never returns anyone else's. */
export async function getLockedNotes(): Promise<LockedNote[]> {
    const rows = await loadAll((from, to) => supabase
        .from("locked_notes")
        .select("*")
        .order("created_at", { ascending: false }).order("id").range(from, to));
    return rows.map(rowToNote);
}

export const createLockedNote = (projectId: string, title: string, locked: Locked): Promise<void> =>
    done(supabase.from("locked_notes").insert({ project_id: projectId, title, ...locked }));

export const updateLockedNote = (id: string, title: string, locked: Locked): Promise<void> =>
    done(supabase.from("locked_notes").update({ title, ...locked }).eq("id", id));

export const deleteLockedNote = (id: string): Promise<void> =>
    done(supabase.from("locked_notes").delete().eq("id", id));
