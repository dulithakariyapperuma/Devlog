import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { NotebookPen, Plus } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import FilterChips from "@/components/FilterChips";
import { Button } from "@/components/ui/button";
import type { Guide, Project } from "@/data/mockData";
import GuideList from "@/features/guides/GuideList";
import SearchBar from "./SearchBar";
import Timeline from "./Timeline";
import { projectHistory, SHOWING, type Showing } from "./history";

interface Props {
    project: Project;
    onAdd: () => void;
    onAddGuide: () => void;
    onUseGuide: (guide: Guide) => void;
}

/**
 * The project's story: its notes and its issues on one timeline, newest first.
 * "?note=ID" shows just that one.
 */
export default function NotesTab({ project, onAdd, onAddGuide, onUseGuide }: Props) {
    const { bugs, editNote, deleteNote } = useWorkspace();
    const [search, setSearch] = useState("");
    const [showing, setShowing] = useState<Showing>("all");
    const [params, setParams] = useSearchParams();
    const onlyId = params.get("note");

    const issues = useMemo(() => bugs.filter((b) => b.projectId === project.id), [bugs, project.id]);

    const moments = useMemo(() => {
        // A link straight to one note wins over the filters.
        const only = project.entries.filter((e) => e.id === onlyId);
        if (only.length > 0) return projectHistory(only, [], "notes");

        const q = search.trim().toLowerCase();
        const matches = (...texts: (string | undefined)[]) =>
            !q || texts.some((text) => text?.toLowerCase().includes(q));

        return projectHistory(
            project.entries.filter((e) => matches(e.title, e.module, e.explanation, e.errorMessage, e.author?.name)),
            issues.filter((b) => matches(b.title, b.module, b.description)),
            showing
        );
    }, [project.entries, issues, onlyId, search, showing]);

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> New note</Button>;
    const guideList = <GuideList project={project} onAdd={onAddGuide} onUse={onUseGuide} />;

    if (project.entries.length === 0 && issues.length === 0) return (
        <>
            {guideList}
            <EmptyState icon={NotebookPen} title="Nothing on the timeline yet" text="When you fix something or work out how to do it, write it down here for the next person. Issues you report show up here too.">
                {newButton}
            </EmptyState>
        </>
    );

    const showsOne = onlyId !== null && moments.length === 1;
    const total = project.entries.length + issues.length;

    return (
        <>
            {!showsOne && guideList}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                {showsOne
                    ? <Button variant="outline" onClick={() => setParams({})}>Show the whole timeline ({total})</Button>
                    : (
                        <>
                            <FilterChips
                                value={showing} onChange={(v) => setShowing(v as Showing)}
                                options={SHOWING.map(([id, label]): [string, string] => [
                                    id,
                                    id === "all" ? `${label} (${total})`
                                        : id === "notes" ? `${label} (${project.entries.length})`
                                            : `${label} (${issues.length})`,
                                ])}
                            />
                            <div className="min-w-[12rem] max-w-md flex-1"><SearchBar value={search} onChange={setSearch} /></div>
                        </>
                    )}
                {newButton}
            </div>
            {moments.length === 0
                ? <p className="py-16 text-center text-sm text-muted-foreground">
                    {search ? "Nothing on the timeline matches your search." : "Nothing here yet."}
                </p>
                : (
                    <Timeline
                        moments={moments} startDate={project.startDate} endDate={project.endDate}
                        onEdit={(note) => editNote(project.id, note)} onDelete={(id) => deleteNote(project.id, id)}
                    />
                )}
        </>
    );
}
