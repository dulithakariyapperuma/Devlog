// Small helpers around Supabase queries.

interface Answer<T> {
    data: T[] | null;
    error: unknown;
}

/** Supabase gives at most this many rows for one question. */
const PAGE = 1000;

/** Reads every row, a page at a time. The query must have a fixed order. */
export async function loadAll<T>(page: (from: number, to: number) => PromiseLike<Answer<T>>): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
        const { data, error } = await page(rows.length, rows.length + PAGE - 1);
        if (error) throw error;
        rows.push(...data!);
        if (data!.length < PAGE) return rows;
    }
}

/** For inserts, deletes and database functions: throws if it didn't work. */
export async function done(query: PromiseLike<{ error: unknown }>): Promise<void> {
    const { error } = await query;
    if (error) throw error;
}

/**
 * For updates, sent with { count: "exact" }. The database answers "fine, nothing
 * changed" when the row is gone, which must not look like it was saved.
 */
export async function changed(query: PromiseLike<{ error: unknown; count: number | null }>): Promise<void> {
    const { error, count } = await query;
    if (error) throw error;
    if (count === 0) throw new Error("Someone deleted it, or you can't open it any more.");
}
