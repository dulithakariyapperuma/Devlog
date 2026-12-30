import { useEffect, useRef, useState } from "react";
import { ExternalLink, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import LinkIcon from "./LinkIcon";
import { linkKind } from "./linkKind";
import { previewOf } from "./preview";

interface Props {
    url: string;
    title: string;
    /** Fills its box instead of keeping the file's own shape. */
    fill?: boolean;
    className?: string;
}

/**
 * Shows a file from Google, Figma or Miro inside the page.
 *
 * The file is never copied here — the frame reads it straight from the other
 * site, so whoever is looking needs access there too. A frame can't tell us
 * whether it loaded someone's document or that site's "ask for access" page,
 * so DevLog always offers the way out: open it in a new tab.
 */
export default function LinkPreview({ url, title, fill = false, className = "" }: Props) {
    const preview = previewOf(url);
    const [loaded, setLoaded] = useState(false);
    const [slow, setSlow] = useState(false);
    const frame = useRef<HTMLIFrameElement | null>(null);

    // Some sites answer a frame with nothing at all when the viewer has no
    // access. After a while, say so rather than spin forever.
    useEffect(() => {
        if (loaded) return;
        const timer = window.setTimeout(() => setSlow(true), 8000);
        return () => window.clearTimeout(timer);
    }, [loaded, url]);

    const kind = linkKind(url);

    if (!preview) {
        return (
            <div className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center ${className}`}>
                <LinkIcon url={url} className="h-6 w-6" />
                <p className="text-sm text-muted-foreground">
                    {kind.label} can't be shown here. Open it to see it.
                </p>
                <Button asChild variant="outline" size="sm" className="gap-2">
                    <a href={url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" /> Open
                    </a>
                </Button>
            </div>
        );
    }

    return (
        <div
            className={`relative overflow-hidden rounded-xl border border-border bg-muted/30 ${className}`}
            style={fill ? undefined : { aspectRatio: String(preview.aspect) }}
        >
            {!loaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center" role="status">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    <p className="text-xs text-muted-foreground">
                        {slow
                            ? "Still loading. If it stays empty, you may not have access to this file yet."
                            : `Loading ${kind.label.toLowerCase()}…`}
                    </p>
                </div>
            )}
            <iframe
                ref={frame}
                src={preview.src}
                title={title}
                loading="lazy"
                onLoad={() => setLoaded(true)}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="fullscreen; clipboard-write"
                className={`h-full w-full border-0 transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
            {preview.needsAccess && loaded && (
                <p className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-[10px] text-muted-foreground shadow-sm">
                    <Lock className="h-3 w-3" /> Needs access in {kind.label.startsWith("Google") ? "Google" : kind.label}
                </p>
            )}
        </div>
    );
}
