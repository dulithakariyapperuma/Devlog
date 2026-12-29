import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import type { SolutionEntry } from "@/data/mockData";
import { CheckCircle2, Clock, Layers, Search, FileCode2 } from "lucide-react";
import { format } from "date-fns";

/** Every note this person wrote, across all projects. */
export default function MyNotes() {
    const { currentUser } = useAuth();
    const { projects } = useWorkspace();
    const [filter, setFilter] = useState<"all" | "resolved" | "in-progress">("all");
    const [search, setSearch] = useState("");

    // Collect all entries authored by current user, tagged with project
    const allMyEntries = useMemo(() => {
        const result: { entry: SolutionEntry; projectName: string; projectId: string }[] = [];
        projects.forEach((p) => {
            p.entries.forEach((e) => {
                if (e.author.id === currentUser?.id) {
                    result.push({ entry: e, projectName: p.name, projectId: p.id });
                }
            });
        });
        return result.sort((a, b) => b.entry.timestamp.getTime() - a.entry.timestamp.getTime());
    }, [projects, currentUser]);

    const filtered = useMemo(() => {
        return allMyEntries.filter(({ entry }) => {
            if (filter !== "all" && entry.status !== filter) return false;
            if (search.trim()) {
                const q = search.toLowerCase();
                return (
                    entry.title.toLowerCase().includes(q) ||
                    entry.module.toLowerCase().includes(q) ||
                    entry.explanation.toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [allMyEntries, filter, search]);

    return (
        <div>
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 mb-6">
                <div className="relative flex-1 min-w-0 w-full sm:w-auto sm:max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Find in my notes"
                        aria-label="Find in my notes"
                        className="w-full pl-9 pr-3 py-2 text-sm bg-muted/40 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 text-foreground placeholder:text-muted-foreground"
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {(["all", "resolved", "in-progress"] as const).map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${filter === f
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted/50 text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            {f === "all" ? "All" : f === "resolved" ? "Solved" : "In progress"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Notes */}
            {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 gap-3 text-muted-foreground">
                    <FileCode2 className="h-10 w-10 opacity-25" />
                    <p className="text-sm">{allMyEntries.length === 0 ? "You haven't written a note yet." : "No notes match."}</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map(({ entry, projectName, projectId }) => (
                        <Link
                            key={entry.id}
                            to={`/projects/${projectId}/notes?note=${entry.id}`}
                            className={`block glass-card rounded-2xl p-5 hover:shadow-lg transition-all duration-200 border-l-4 ${entry.status === "resolved"
                                ? "border-l-emerald-400"
                                : "border-l-amber-400"
                                }`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <span
                                            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${entry.status === "resolved" ? "status-resolved" : "status-in-progress"
                                                }`}
                                        >
                                            {entry.status === "resolved" ? (
                                                <CheckCircle2 className="h-3 w-3" />
                                            ) : (
                                                <Clock className="h-3 w-3" />
                                            )}
                                            {entry.status === "resolved" ? "Solved" : "In progress"}
                                        </span>
                                        <span className="text-[11px] text-primary font-semibold bg-primary/5 border border-primary/10 px-2 py-0.5 rounded-md">
                                            {projectName}
                                        </span>
                                    </div>
                                    <h2 className="font-bold text-sm text-foreground leading-snug mb-1">{entry.title}</h2>
                                    <div className="flex items-center gap-1 mb-2">
                                        <Layers className="h-3 w-3 text-primary" />
                                        <span className="text-[11px] text-muted-foreground">{entry.module}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{entry.explanation}</p>
                                </div>
                                <span className="text-[11px] text-muted-foreground shrink-0 mt-0.5">
                                    {format(entry.timestamp, "dd MMM · h:mm a")}
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
