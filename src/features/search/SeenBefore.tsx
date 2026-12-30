import { useDeferredValue, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Bug, ExternalLink, History, NotebookPen } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { findSimilar, type Draft, type PastItem } from "./similar";

interface Props {
    /** What is being typed now. */
    draft: Draft;
    /** Everything written before, from this project. */
    past: PastItem[];
    /** The item being edited, so a note never matches itself. */
    excludeId?: string;
}

/**
 * "Seen this before?" — what the team already wrote about the thing someone is
 * writing now, shown while the form is still open.
 *
 * It only ever suggests. Nothing is blocked, and nothing is filled in: the
 * person decides whether their issue really is the old one. Each goes to a new
 * tab, so reading the old one doesn't throw away the half-written new one.
 */
export default function SeenBefore({ draft, past, excludeId }: Props) {
    const { everyone } = useAuth();
    // Match on what has settled, not on every keystroke.
    const steady = useDeferredValue(draft);

    const matches = useMemo(
        () => findSimilar(steady, excludeId ? past.filter((p) => p.id !== excludeId) : past),
        [steady, past, excludeId]
    );

    if (matches.length === 0) return null;

    return (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3" role="status">
            <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
                <History className="h-4 w-4 shrink-0" />
                Seen this before?
            </p>
            <p className="mt-0.5 text-xs text-amber-900/80">
                {matches.length === 1 ? "This looks close to something" : "These look close to something"} the team already wrote.
            </p>
            <ul className="mt-2.5 space-y-1.5">
                {matches.map(({ item, shared }) => {
                    const Icon = item.kind === "Bug" ? Bug : NotebookPen;
                    const who = everyone.find((m) => m.id === item.whoId);
                    return (
                        <li key={`${item.kind}-${item.id}`}>
                            <Link
                                to={item.to} target="_blank" rel="noopener noreferrer"
                                className="group flex items-start gap-2.5 rounded-md bg-background/70 px-2.5 py-2 transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1.5">
                                        <span className="truncate text-sm font-medium text-foreground">{item.title}</span>
                                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                                    </span>
                                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                        <span className={item.solved ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>
                                            {item.statusLabel}
                                        </span>
                                        {item.area && ` · ${item.area}`}
                                        {who && ` · ${who.name.split(" ")[0]}`}
                                        {` · ${formatDistanceToNow(item.when, { addSuffix: true })}`}
                                    </span>
                                    <span className="mt-1 flex flex-wrap gap-1">
                                        {shared.map((word) => (
                                            <span key={word} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-900">
                                                {word}
                                            </span>
                                        ))}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
