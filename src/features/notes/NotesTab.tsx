import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { NotebookPen, Plus } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import type { Guide, Project } from "@/data/mockData";
import GuideList from "@/features/guides/GuideList";
import SearchBar from "./SearchBar";
import Timeline from "./Timeline";

interface Props {
    project: Project;
    onAdd: () => void;
    onAddGuide: () => void;
    onUseGuide: (guide: Guide) => void;
}

/** The project's guides, and its fixes and how-tos on a timeline. "?note=ID" shows just that one. */
export default function NotesTab({ project, onAdd, onAddGuide, onUseGuide }: Props) {
    const { editNote, deleteNote } = useWorkspace();
    const [search, setSearch] = useState("");
    const [params, setParams] = useSearchParams();
    const onlyId = params.get("note");

    const notes = useMemo(() => {
        const only = project.entries.filter((e) => e.id === onlyId);
        if (only.length > 0) return only;
        const q = search.trim().toLowerCase();
        return project.entries.filter((e) =>
            !q || [e.title, e.module, e.explanation, e.errorMessage, e.author.name].some((text) => text?.toLowerCase().includes(q))
        );
    }, [project.entries, onlyId, search]);

    const newButton = <Button className="gap-2" onClick={onAdd}><Plus className="h-4 w-4" /> New note</Button>;

    const guideList = <GuideList project={project} onAdd={onAddGuide} onUse={onUseGuide} />;

    if (project.entries.length === 0) return (
        <>
            {guideList}
            <EmptyState icon={NotebookPen} title="No notes yet" text="When you fix something or work out how to do it, write it down here for the next person.">
                {newButton}
            </EmptyState>
        </>
    );

    const showsOne = notes.length === 1 && notes[0].id === onlyId;
    return (
        <>
            {!showsOne && guideList}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                {showsOne
                    ? <Button variant="outline" onClick={() => setParams({})}>Show all {project.entries.length} notes</Button>
                    : <div className="flex-1 min-w-[14rem] max-w-md"><SearchBar value={search} onChange={setSearch} /></div>}
                {newButton}
            </div>
            {notes.length === 0
                ? <p className="py-16 text-center text-sm text-muted-foreground">No notes match your search.</p>
                : (
                    <Timeline
                        entries={notes} startDate={project.startDate} endDate={project.endDate}
                        onEdit={(note) => editNote(project.id, note)} onDelete={(id) => deleteNote(project.id, id)}
                    />
                )}
        </>
    );
}
