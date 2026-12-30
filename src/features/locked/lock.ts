/**
 * lock.ts
 * Locking a note with a PIN, in the browser.
 *
 * The PIN never leaves this file. What goes to the server is only the locked
 * text, the salt and the starting value — never the PIN, never the key it
 * makes, never the words. Nobody who reads the database, DevLog included, can
 * open a note without the PIN the person who wrote it chose.
 *
 * This also means there is no way back. Forget the PIN and the note is gone;
 * nobody can be asked to recover it. The screens say so before anything is
 * saved.
 */

/** How much work one guess costs. The OWASP figure for PBKDF2-SHA256. */
const ROUNDS = 600_000;

/** Short PINs are quick to guess. Six digits is the least worth allowing. */
export const SHORTEST_PIN = 6;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Bytes backed by a plain ArrayBuffer.
 *
 * TextEncoder and friends may hand back a view onto shared memory, which
 * WebCrypto will not take, so everything going into it is copied here first.
 */
type Bytes = Uint8Array<ArrayBuffer>;

function bytesOf(text: string): Bytes {
    const from = encoder.encode(text);
    const to = new Uint8Array(new ArrayBuffer(from.length)) as Bytes;
    to.set(from);
    return to;
}

/** Built a chunk at a time: a long note would otherwise overflow the stack. */
function toBase64(bytes: Uint8Array): string {
    let text = "";
    for (let at = 0; at < bytes.length; at += 0x8000) {
        text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    }
    return btoa(text);
}

function fromBase64(text: string): Bytes {
    const binary = atob(text);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length)) as Bytes;
    for (let at = 0; at < binary.length; at += 1) bytes[at] = binary.charCodeAt(at);
    return bytes;
}

/** Turns a PIN into a key. Slow on purpose, so guessing costs real time. */
async function keyFrom(pin: string, salt: Bytes): Promise<CryptoKey> {
    const base = await crypto.subtle.importKey("raw", bytesOf(pin), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: ROUNDS, hash: "SHA-256" },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
    );
}

/** A locked note as it is stored. None of it means anything without the PIN. */
export interface Locked {
    salt: string;
    iv: string;
    body: string;
}

/** Says what is wrong with a PIN, or null when it will do. */
export function pinProblem(pin: string): string | null {
    if (pin.length === 0) return "Choose a PIN.";
    if (pin.length < SHORTEST_PIN) return `A PIN needs ${SHORTEST_PIN} characters at least.`;
    if (/^(.)\1*$/.test(pin)) return "That PIN is the same character over and over.";
    if (/^(0123456789|123456789|12345678|1234567|123456|654321|987654)/.test(pin)) return "That PIN is too easy to guess.";
    return null;
}

/** Locks words with a PIN. Each note gets its own salt and starting value. */
export async function lock(text: string, pin: string): Promise<Locked> {
    const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16))) as Bytes;
    const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12))) as Bytes;
    const key = await keyFrom(pin, salt);
    const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytesOf(text));
    return { salt: toBase64(salt), iv: toBase64(iv), body: toBase64(new Uint8Array(body)) };
}

/**
 * Opens a locked note, or says the PIN is wrong.
 *
 * AES-GCM checks itself, so a wrong PIN fails here rather than returning
 * nonsense. Nothing is stored to compare a PIN against.
 */
export async function unlock(locked: Locked, pin: string): Promise<string> {
    const key = await keyFrom(pin, fromBase64(locked.salt));
    try {
        const text = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: fromBase64(locked.iv) }, key, fromBase64(locked.body),
        );
        return decoder.decode(text);
    } catch {
        throw new Error("That PIN doesn't open this note.");
    }
}
