import type { ProjectLink } from "@/data/mockData";
import {
    FileSpreadsheet, FileText, Figma, Folder, Github, Globe, ListTodo,
    Palette, PenTool, Presentation, Video, type LucideIcon,
} from "lucide-react";

export interface LinkKind {
    label: string;
    icon: LucideIcon;
    /** Google asks for its own permission, so people need access there too. */
    isGoogle?: boolean;
}

/** Tidies what someone pasted. Answers null if it isn't a web address. */
export function cleanUrl(input: string): string | null {
    const text = input.trim();
    if (!text || /\s/.test(text)) return null;
    // "docs.google.com/…" without the https:// is fine. "javascript:…" is not.
    const hasScheme = /^https?:\/\//i.test(text);
    const withScheme = hasScheme ? text : `https://${text}`;
    try {
        const url = new URL(withScheme);
        // A name and password inside a link would be shown to the whole project.
        if (url.username || url.password) return null;
        // "http://build-server:8080" is a real address inside an office. "build" is not.
        return hasScheme || url.hostname.includes(".") ? url.href : null;
    } catch {
        return null;
    }
}

const on = (host: string, site: string) => host === site || host.endsWith(`.${site}`);

export function linkKind(url: string): LinkKind {
    let hostname: string, pathname: string;
    try {
        ({ hostname, pathname } = new URL(url));
    } catch {
        return { label: "Link", icon: Globe };
    }
    if (hostname === "docs.google.com") {
        if (pathname.startsWith("/document")) return { label: "Google Doc", icon: FileText, isGoogle: true };
        if (pathname.startsWith("/spreadsheets")) return { label: "Google Sheet", icon: FileSpreadsheet, isGoogle: true };
        if (pathname.startsWith("/presentation")) return { label: "Google Slides", icon: Presentation, isGoogle: true };
        if (pathname.startsWith("/forms")) return { label: "Google Form", icon: ListTodo, isGoogle: true };
    }
    if (hostname === "drive.google.com") {
        return pathname.includes("/folders/")
            ? { label: "Drive folder", icon: Folder, isGoogle: true }
            : { label: "Drive file", icon: FileText, isGoogle: true };
    }
    if (on(hostname, "github.com")) return { label: "GitHub", icon: Github };
    if (on(hostname, "figma.com")) {
        return pathname.startsWith("/board/")
            ? { label: "FigJam board", icon: PenTool }
            : { label: "Figma", icon: Figma };
    }
    if (on(hostname, "miro.com")) return { label: "Miro board", icon: PenTool };
    if (on(hostname, "loom.com")) return { label: "Loom video", icon: Video };
    if (on(hostname, "youtube.com") || hostname === "youtu.be") return { label: "YouTube", icon: Video };
    if (on(hostname, "canva.com")) return { label: "Canva", icon: Palette };
    return { label: hostname.replace(/^www\./, ""), icon: Globe };
}

/** For sorting: the pinned links come first, and the rest keep their order. */
export const pinnedFirst = (a: ProjectLink, b: ProjectLink): number => Number(b.pinned) - Number(a.pinned);
