/**
 * similar.ts
 * Finds what the team already wrote about the thing someone is writing now.
 *
 * People forget the bug they reported in March, so they report it again in
 * November. Searching only helps someone who remembers there is something to
 * search for. So DevLog does the looking itself, while the form is still open.
 *
 * Words that almost every note uses ("page", "error") say little about what a
 * note is about. Words only two notes share ("webhook", "429") say a lot. So a
 * shared word counts for more the rarer it is across everything written before.
 */

/** Something written before: a bug report or a note. */
export interface PastItem {
    id: string;
    kind: "Bug" | "Note";
    title: string;
    /** The part of the project it belongs to. */
    area: string;
    /** Everything else written about it, run together. */
    text: string;
    /** Fixed bugs and solved notes hold the answer, so they come first. */
    solved: boolean;
    /** "Fixed", "Open", "Solved"… shown as it is. */
    statusLabel: string;
    when: Date;
    whoId?: string;
    /** Where to go to read it. */
    to: string;
}

/** What someone is typing right now. */
export interface Draft {
    title: string;
    area: string;
    text: string;
}

export interface Match {
    item: PastItem;
    /** Roughly 0 to 1. Only matches worth showing are returned. */
    score: number;
    /** The words that made it match, strongest first. */
    shared: string[];
}

/**
 * Words too common to tell two issues apart. Kept short on purpose: a longer
 * list starts throwing away words that matter in one project but not another.
 */
const EVERYDAY = new Set([
    "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was", "one", "our", "out",
    "his", "has", "its", "who", "did", "yes", "she", "him", "how", "now", "get", "got", "see", "way", "use",
    "this", "that", "with", "from", "they", "them", "were", "been", "have", "when", "what", "your", "some",
    "then", "than", "will", "would", "could", "should", "there", "their", "which", "while", "after", "before",
    "does", "doesn", "don", "didn", "isn", "wasn", "cant", "can't", "into", "onto", "over", "under", "about",
    "just", "only", "also", "very", "more", "most", "much", "many", "such", "each", "every", "same", "other",
    "any", "because", "being", "doing", "where", "still", "again", "once", "here",
]);

/**
 * Cuts the common endings off a word, so "refreshes" and "refresh" count as
 * the same thing — one person writes "the page refreshes", the next writes
 * "on refresh", and they mean one bug.
 *
 * This is not proper grammar and doesn't try to be: "status" becomes "statu".
 * That costs nothing, because both sides are cut the same way and only have to
 * agree with each other.
 */
function shorten(word: string): string {
    if (word.length <= 4 || /\d/.test(word)) return word;
    for (const ending of ["ing", "ies", "es", "ed", "s"]) {
        if (word.endsWith(ending) && word.length - ending.length >= 3) {
            return ending === "ies" ? `${word.slice(0, -3)}y` : word.slice(0, -ending.length);
        }
    }
    return word;
}

/**
 * The words in a piece of text, lowercased, shortened to their stem, with the
 * everyday ones dropped. Keeps numbers, so "429" and "500" still count.
 */
export function words(text: string): string[] {
    const found = text.toLowerCase().match(/[a-z0-9][a-z0-9'_-]*/g) ?? [];
    return found.filter((word) => word.length > 2 && !EVERYDAY.has(word)).map(shorten);
}

const setOf = (...texts: string[]) => new Set(words(texts.join(" ")));

/** Below this, a match is more noise than help. */
const WORTH_SHOWING = 0.17;

/**
 * What the team already wrote that looks like this draft, best first.
 *
 * Nothing is returned until the draft says enough to match on, so the panel
 * doesn't flicker through nonsense while someone types their first word.
 */
export function findSimilar(draft: Draft, items: PastItem[], limit = 3): Match[] {
    const draftTitle = setOf(draft.title);
    const draftAll = setOf(draft.title, draft.area, draft.text);
    if (draftAll.size < 2 || items.length === 0) return [];

    // How many of the old items use each word.
    const seenIn = new Map<string, number>();
    const itemWords = items.map((item) => {
        const all = setOf(item.title, item.area, item.text);
        all.forEach((word) => seenIn.set(word, (seenIn.get(word) ?? 0) + 1));
        return { item, all, title: setOf(item.title) };
    });

    /** A rare word counts for more than a word everything uses. */
    const weight = (word: string) => Math.log(1 + items.length / (1 + (seenIn.get(word) ?? 0)));

    // The best a match could possibly score, so the result reads as a fraction.
    const possible = [...draftAll].reduce((total, word) => total + weight(word), 0);
    if (possible === 0) return [];

    const area = draft.area.trim().toLowerCase();

    const matches = itemWords.map(({ item, all, title }): Match => {
        const shared = [...draftAll].filter((word) => all.has(word));
        let score = shared.reduce((total, word) => total + weight(word), 0);

        // A word in both titles is a stronger sign than one buried in the text.
        score += [...draftTitle].filter((word) => title.has(word))
            .reduce((total, word) => total + weight(word) * 0.5, 0);

        score /= possible;

        // Same part of the project, and already answered: both make it likelier
        // to be the one someone is about to write again.
        if (area && item.area.trim().toLowerCase() === area) score *= 1.25;
        if (item.solved) score *= 1.15;

        return {
            item,
            score,
            shared: shared.sort((a, b) => weight(b) - weight(a)).slice(0, 4),
        };
    });

    // One word in common is thin evidence, so ask more of it. A genuinely rare
    // word — an error code, a library name — still clears the higher bar on its
    // own, while a single ordinary word no longer drags up an unrelated note.
    return matches
        .filter((m) => m.shared.length > 0 && m.score >= WORTH_SHOWING * (m.shared.length === 1 ? 1.8 : 1))
        .sort((a, b) => b.score - a.score || b.item.when.getTime() - a.item.when.getTime())
        .slice(0, limit);
}
