import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, FolderPlus, Search } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import EmptyState from "@/components/EmptyState";
import FilterChips from "@/components/FilterChips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Project } from "@/data/mockData";
import { usePageTitle } from "@/hooks/use-page-title";
import ProjectCard from "./ProjectCard";
import ProjectFormModal from "./ProjectFormModal";
import { PROJECT_STATUS } from "./projectStatus";

const ORDER = Object.keys(PROJECT_STATUS);

/** Every project this person can open, grouped by client. */
export default function ProjectsPage() {
    const { currentUser } = useAuth();
    const { projects, saveProject } = useWorkspace();
    const navigate = useNavigate();
    usePageTitle("Projects");
    const [adding, setAdding] = useState(false);
    const [status, setStatus] = useState("all");
    const [search, setSearch] = useState("");

    const groups = useMemo(() => {
        const q = search.trim().toLowerCase();
        const byClient = new Map<string, Project[]>();
        projects
            .filter((p) => status === "all" || p.status === status)
            .filter((p) => !q || `${p.name} ${p.client} ${p.description}`.toLowerCase().includes(q))
            .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
            .forEach((p) => byClient.set(p.client, [...(byClient.get(p.client) ?? []), p]));
        // Clients from A to Z, and projects without one at the end.
        return [...byClient].sort(([a], [b]) => (a ? (b ? a.localeCompare(b) : -1) : 1));
    }, [projects, status, search]);

    const create = async (project: Project) => {
        if (await saveProject(project)) navigate(`/projects/${project.id}`);
    };

    const newButton = (
        <Button className="gap-2" onClick={() => setAdding(true)}>
            <FolderPlus className="h-4 w-4" /> New project
        </Button>
    );

    return (
        <>
            <div className="flex items-center justify-between gap-4 mb-6">
                <h1 className="text-2xl font-bold text-foreground">Projects</h1>
                {projects.length > 0 && newButton}
            </div>

            {projects.length === 0 ? (
                <EmptyState
                    icon={FolderKanban}
                    title={currentUser?.isAdmin ? "No projects yet" : "You're not on a project yet"}
                    text={currentUser?.isAdmin
                        ? "Create one, add your team, and keep its tasks, files and notes together."
                        : "Ask your office admin or project lead to add you, or start a project of your own."}
                >
                    {newButton}
                </EmptyState>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3 mb-6">
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a project or client" aria-label="Find a project or client" className="pl-9 bg-card/60" />
                        </div>
                        <FilterChips
                            value={status}
                            onChange={setStatus}
                            options={[["all", "All"], ...Object.entries(PROJECT_STATUS).map(([id, s]) => [id, s.label] as [string, string])]}
                        />
                    </div>

                    {groups.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">No projects match.</p>}
                    {groups.map(([client, list]) => (
                        <section key={client} className="mb-8">
                            {/* No headings while nobody uses clients. */}
                            {(client || groups.length > 1) && (
                                <h2 className="text-sm font-semibold text-muted-foreground mb-3">{client || "No client"}</h2>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                {list.map((project) => <ProjectCard key={project.id} project={project} />)}
                            </div>
                        </section>
                    ))}
                </>
            )}

            <ProjectFormModal open={adding} onOpenChange={setAdding} onSubmit={create} />
        </>
    );
}
