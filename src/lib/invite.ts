// An invite link looks like https://your-app/?invite=CODE. The code is kept in
// the browser until it is used, so it survives sign-up and email confirmation.
const KEY = "devlog:invite";

export function inviteLink(code: string): string {
    return `${window.location.origin}/?invite=${code}`;
}

/** Accepts a whole invite link or just the code. */
export function codeFromInput(input: string): string {
    const text = input.trim();
    return text.match(/[?&]invite=([^&#\s]+)/)?.[1] ?? text;
}

/** Call once at start-up: remembers an invite in the address bar and tidies the URL. */
export function captureInvite(): void {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("invite");
    if (!code) return;
    localStorage.setItem(KEY, code);
    url.searchParams.delete("invite");
    window.history.replaceState(null, "", url);
}

export const pendingInvite = (): string => localStorage.getItem(KEY) ?? "";
export const clearInvite = (): void => localStorage.removeItem(KEY);
