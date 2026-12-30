/**
 * preview.ts
 * Turns a saved link into an address that can be shown inside the page.
 *
 * Nothing is uploaded or copied: the file stays in Google, Figma or wherever it
 * lives, and the frame shows it straight from there. So whoever looks at the
 * preview still needs access to the file itself — if they don't have it, the
 * frame shows that site's own "ask for access" page.
 */

/** How a link can be shown inside DevLog. */
export interface Preview {
    /** The address for the frame. */
    src: string;
    /** Width divided by height, for the box the frame sits in. */
    aspect: number;
    /** The people looking also need access on the other site. */
    needsAccess: boolean;
}

/** Portrait, like a page of A4. */
const PAGE = 3 / 4;
/** A wide box, for sheets and boards. */
const WIDE = 4 / 3;
/** Film, for slides and video. */
const SCREEN = 16 / 9;

/**
 * The id in a Google address. Covers both the ordinary
 * `/document/d/<id>/edit` and the published `/document/d/e/<id>/pub`.
 */
function googleId(pathname: string): string | null {
    const match = pathname.match(/\/d\/(?:e\/)?([A-Za-z0-9_-]{8,})/);
    return match ? match[1] : null;
}

/** Published-to-the-web links have `/d/e/` and need their own addresses. */
const isPublished = (pathname: string) => pathname.includes("/d/e/");

/** The id in a Drive folder address. */
function driveFolderId(pathname: string): string | null {
    const match = pathname.match(/\/folders\/([A-Za-z0-9_-]{8,})/);
    return match ? match[1] : null;
}

function youTubeId(url: URL): string | null {
    if (url.hostname === "youtu.be") return url.pathname.slice(1) || null;
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]+)/);
    return match ? match[1] : null;
}

const on = (host: string, site: string) => host === site || host.endsWith(`.${site}`);

/**
 * The address to show inside the page, or null when a link cannot be shown —
 * then DevLog just offers to open it in a new tab.
 */
export function previewOf(url: string): Preview | null {
    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch {
        return null;
    }
    // Only https can go in a frame; http would be blocked as mixed content.
    if (parsed.protocol !== "https:") return null;

    const { hostname, pathname } = parsed;
    const google = (src: string, aspect: number): Preview => ({ src, aspect, needsAccess: true });

    if (hostname === "docs.google.com") {
        const id = googleId(pathname);
        if (!id) return null;
        const published = isPublished(pathname);

        if (pathname.startsWith("/document")) {
            return google(published
                ? `https://docs.google.com/document/d/e/${id}/pub?embedded=true`
                : `https://docs.google.com/document/d/${id}/preview`, PAGE);
        }
        if (pathname.startsWith("/spreadsheets")) {
            return google(published
                ? `https://docs.google.com/spreadsheets/d/e/${id}/pubhtml?widget=true&headers=false`
                : `https://docs.google.com/spreadsheets/d/${id}/preview`, WIDE);
        }
        if (pathname.startsWith("/presentation")) {
            return google(published
                ? `https://docs.google.com/presentation/d/e/${id}/embed`
                : `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=60000`, SCREEN);
        }
        if (pathname.startsWith("/forms")) {
            return google(`https://docs.google.com/forms/d/e/${id}/viewform?embedded=true`, PAGE);
        }
        return null;
    }

    if (hostname === "drive.google.com") {
        const folder = driveFolderId(pathname);
        if (folder) return google(`https://drive.google.com/embeddedfolderview?id=${folder}#grid`, WIDE);
        const id = googleId(pathname) ?? parsed.searchParams.get("id");
        if (id) return google(`https://drive.google.com/file/d/${id}/preview`, WIDE);
        return null;
    }

    // Figma covers design files, prototypes and FigJam boards with one address.
    if (on(hostname, "figma.com")) {
        if (!/^\/(file|design|board|proto|slides)\//.test(pathname)) return null;
        return {
            src: `https://www.figma.com/embed?embed_host=devlog&url=${encodeURIComponent(parsed.href)}`,
            aspect: WIDE,
            needsAccess: true,
        };
    }

    if (on(hostname, "miro.com")) {
        const match = pathname.match(/\/app\/board\/([A-Za-z0-9_=-]+)/);
        if (!match) return null;
        return { src: `https://miro.com/app/live-embed/${match[1]}/`, aspect: WIDE, needsAccess: true };
    }

    if (on(hostname, "loom.com")) {
        const match = pathname.match(/\/(?:share|embed)\/([A-Za-z0-9]+)/);
        if (!match) return null;
        return { src: `https://www.loom.com/embed/${match[1]}`, aspect: SCREEN, needsAccess: true };
    }

    if (on(hostname, "youtube.com") || hostname === "youtu.be") {
        const id = youTubeId(parsed);
        if (!id) return null;
        return { src: `https://www.youtube-nocookie.com/embed/${id}`, aspect: SCREEN, needsAccess: false };
    }

    if (on(hostname, "canva.com")) {
        const match = pathname.match(/\/design\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)/);
        if (!match) return null;
        return {
            src: `https://www.canva.com/design/${match[1]}/${match[2]}/view?embed`,
            aspect: SCREEN,
            needsAccess: true,
        };
    }

    return null;
}

/** True when a link can be shown inside DevLog. */
export const canPreview = (url: string): boolean => previewOf(url) !== null;
