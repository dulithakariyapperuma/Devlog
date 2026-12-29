import type { ProjectLink } from "@/data/mockData";
import { Pin } from "lucide-react";
import LinkIcon from "./LinkIcon";
import { linkKind } from "./linkKind";

/** A saved link. Opens in a new tab. */
export default function LinkRow({ link }: { link: ProjectLink }) {
    return (
        <a
            href={link.url} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
        >
            <LinkIcon url={link.url} />
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">{link.title}</span>
            {link.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Pinned" />}
            <span className="text-xs text-muted-foreground shrink-0 max-w-[40%] truncate">{linkKind(link.url).label}</span>
        </a>
    );
}
