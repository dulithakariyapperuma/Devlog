/**
 * chatLink.ts
 * The place the team already talks, outside DevLog.
 *
 * DevLog's own chat only reaches someone who has DevLog open. Everyone's phone
 * already buzzes for Google Chat, WhatsApp, Slack or Teams, so the project
 * keeps a link to that place and people can jump straight to it.
 */

export interface ChatPlace {
    /** "Google Chat", "WhatsApp"… shown on the button. */
    label: string;
    /** True when DevLog recognised the site, so the name can be trusted. */
    known: boolean;
}

const on = (host: string, site: string) => host === site || host.endsWith(`.${site}`);

/** What kind of chat a link points at. */
export function chatPlace(url: string): ChatPlace {
    let hostname: string;
    try {
        ({ hostname } = new URL(url));
    } catch {
        return { label: "Team chat", known: false };
    }

    if (on(hostname, "chat.google.com") || hostname === "chat.google.com") return { label: "Google Chat", known: true };
    if (on(hostname, "whatsapp.com") || on(hostname, "wa.me")) return { label: "WhatsApp", known: true };
    if (on(hostname, "slack.com")) return { label: "Slack", known: true };
    if (on(hostname, "teams.microsoft.com") || on(hostname, "teams.live.com")) return { label: "Microsoft Teams", known: true };
    if (on(hostname, "discord.com") || on(hostname, "discord.gg")) return { label: "Discord", known: true };
    if (on(hostname, "t.me") || on(hostname, "telegram.me")) return { label: "Telegram", known: true };

    return { label: hostname.replace(/^www\./, ""), known: false };
}

/**
 * Tidies what someone pasted, or answers null if it can't be used.
 *
 * Only https is allowed. A chat link is shown to the whole project and opened
 * with one tap, so it must not be able to carry a password or run a script.
 */
export function cleanChatLink(input: string): string | null {
    const text = input.trim();
    if (!text) return "";
    if (/\s/.test(text)) return null;
    const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
    try {
        const url = new URL(withScheme);
        if (url.protocol !== "https:") return null;
        if (url.username || url.password) return null;
        if (!url.hostname.includes(".")) return null;
        return url.href;
    } catch {
        return null;
    }
}
