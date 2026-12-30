import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bug, Plus } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import FilterChips from "@/components/FilterChips";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BugReport, Project } from "@/data/mockData";
import BugCard from "./BugCard";
import { PRIORITIES, SEVERITIES } from "./labels";

const isUnfixed = (bug: BugReport) => bug.status === "open" || bug.status === "in-review";
const order = (labels: object, value: string) => Object.keys(labels).indexOf(value);
const SORTS: Record<string, [string, (a: BugReport, b: BugReport) => number]> = {
    newest: ["Newest first", (a, b) => b.timestamp.getTime() - a.timestamp.getTime()],
    severity: ["Worst first", (a, b) => order(SEVERITIES, a.severity) - order(SEVERITIES, b.severity)],
    priority: ["Fix first", (a, b) => order(PRIORITIES, a.priority) - order(PRIORITIES, b.priority)],
};

/** The project's issues. "?issue=ID" shows one of them, whatever the filters say. */
export default function BugsTab({ project, onAdd }: { project: Project; onAdd: () => void }) {
    const workspace = useWorkspace();
    const [params, setParams] = useSearchParams();
    const [search, setSearch] = useState("");
    const [view, setView] = useState("unfixed");
    const [sort, setSort] = useState("newest");
    const bugs = useMemo(() => workspace.bugs.filter((b) => b.projectId === project.id), [workspace.bugs, project.id]);
    const pointed = bugs.find((b) => b.id === params.get("issue"));

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> Report an issue</Button>;
    if (bugs.length === 0) return (
        <EmptyState icon={Bug} title="No issues reported" text="Found something broken? Write it down here and give it to someone on the project.">{newButton}</EmptyState>
    );

    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = pointed ? [pointed] : bugs
        .filter((b) => view === "all" || isUnfixed(b) === (view === "unfixed"))
        .filter((b) => words.every((w) => `${b.title} ${b.description} ${b.module}`.toLowerCase().includes(w)))
        .sort(SORTS[sort][1]);
    const unfixed = bugs.filter(isUnfixed);
    const critical = unfixed.filter((b) => b.severity === "critical").length;

    return (
        <>
            {critical > 0 && !pointed && <div className="mb-4"><Notice kind="error">{critical === 1 ? "1 critical issue is" : `${critical} critical issues are`} not fixed yet.</Notice></div>}
            <div className="flex flex-wrap items-center gap-3 mb-5">
                {pointed ? <Button variant="outline" onClick={() => setParams({})}>Show all issues</Button> : (
                    <>
                        <FilterChips value={view} onChange={setView} options={[["unfixed", `To fix (${unfixed.length})`], ["fixed", `Fixed (${bugs.length - unfixed.length})`], ["all", "All"]]} />
                        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find an issue" aria-label="Find an issue" className="flex-1 min-w-[10rem] max-w-xs" />
                        <Select value={sort} onValueChange={setSort}>
                            <SelectTrigger className="w-36" aria-label="Order"><SelectValue /></SelectTrigger>
                            <SelectContent>{Object.entries(SORTS).map(([id, [label]]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent>
                        </Select>
                    </>
                )}
                <div className="ml-auto">{newButton}</div>
            </div>
            {shown.length === 0
                ? <p className="py-16 text-center text-sm text-muted-foreground">{search ? "No issues match." : view === "unfixed" ? "Nothing to fix right now." : "Nothing here yet."}</p>
                : <ul className="grid gap-4 lg:grid-cols-2 items-start">{shown.map((bug) => <BugCard key={bug.id} bug={bug} project={project} startsOpen={bug === pointed} />)}</ul>}
        </>
    );
}
