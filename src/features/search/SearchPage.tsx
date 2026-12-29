import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ListChecks, NotebookPen, Search } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import LinkIcon from "@/features/files/LinkIcon";
import { searchAll, type Result } from "./search";

const row = "flex items-start gap-3 rounded-xl glass-card p-4 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-shadow";

function ResultRow({ result }: { result: Result }) {
    const content = (
        <>
            {result.kind === "File" ? <LinkIcon url={result.to} className="mt-0.5" />
                : result.kind === "Task" ? <ListChecks className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                    : <NotebookPen className="h-4 w-4 mt-0.5 shrink-0 text-primary" />}
            <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-foreground truncate">{result.title}</span>
                <span className="block text-xs text-muted-foreground truncate">{result.text}</span>
            </span>
            <span className="text-xs text-muted-foreground shrink-0">{result.kind}</span>
        </>
    );
    return result.isExternal
        ? <a href={result.to} target="_blank" rel="noopener noreferrer" className={row}>{content}</a>
        : <Link to={result.to} className={row}>{content}</Link>;
}

/** Finds anything in the projects this person can open. */
export default function SearchPage() {
    const workspace = useWorkspace();
    // The words stay in the address, so going back from a result shows the list again.
    const [params, setParams] = useSearchParams();
    const query = params.get("q") ?? "";
    const results = useMemo(() => searchAll(query, workspace), [query, workspace]);

    return (
        <>
            <h1 className="text-2xl font-bold text-foreground mb-5">Search</h1>
            <div className="relative mb-8">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <input
                    autoFocus
                    aria-label="Search"
                    value={query}
                    onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
                    placeholder="Find tasks, files and notes in your projects"
                    className="w-full pl-12 pr-5 py-4 text-base bg-card/70 border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/30 text-foreground placeholder:text-muted-foreground"
                />
            </div>

            {query.trim() && (
                <p className="text-sm text-muted-foreground mb-4" role="status">
                    {results.length === 0 ? `Nothing found for "${query.trim()}".` : `${results.length} found`}
                </p>
            )}
            <div className="space-y-8">
                {workspace.projects.map((project) => {
                    const here = results.filter((r) => r.projectId === project.id);
                    return here.length > 0 && (
                        <section key={project.id}>
                            <h2 className="text-sm font-semibold mb-3">
                                <Link to={`/projects/${project.id}`} className="text-primary hover:underline underline-offset-2">{project.name}</Link>
                            </h2>
                            <div className="space-y-2">{here.map((r) => <ResultRow key={r.id} result={r} />)}</div>
                        </section>
                    );
                })}
            </div>
        </>
    );
}
