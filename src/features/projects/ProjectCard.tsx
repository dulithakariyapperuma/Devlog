import { Link } from "react-router-dom";
import { CalendarRange } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import PersonAvatar from "@/components/PersonAvatar";
import type { Project } from "@/data/mockData";
import { avatarColor } from "@/lib/avatar";
import { PROJECT_STATUS } from "./projectStatus";

const count = (n: number, one: string, many = `${one}s`) => (
    <span><span className="font-semibold text-foreground">{n}</span> {n === 1 ? one : many}</span>
);

export default function ProjectCard({ project }: { project: Project }) {
    const { allMembers } = useAuth();
    const { tasks, links } = useWorkspace();
    const status = PROJECT_STATUS[project.status];
    const people = allMembers.filter((m) => project.memberIds.includes(m.id));

    return (
        <Link
            to={`/projects/${project.id}`}
            className="glass-card rounded-2xl overflow-hidden flex flex-col hover:shadow-2xl hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all duration-200"
        >
            <div className={`h-1.5 w-full bg-gradient-to-r ${avatarColor(project.id)} opacity-40`} />
            <div className="p-5 flex flex-col flex-1">
                <div className="flex items-start gap-3 mb-2">
                    <h3 className="font-bold text-[15px] text-foreground leading-snug flex-1 min-w-0 truncate">{project.name}</h3>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${status.className}`}>{status.label}</span>
                </div>
                <p className="text-[13px] text-muted-foreground leading-relaxed mb-4 line-clamp-2">{project.description}</p>

                <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mb-4">
                    {count(tasks.filter((t) => t.projectId === project.id && t.status !== "done").length, "open task")}
                    {count(links.filter((l) => l.projectId === project.id).length, "file")}
                    {count(project.entries.length, "note")}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-4 min-h-[2.75rem]">
                    <div className="flex -space-x-2">
                        {people.slice(0, 5).map((m) => <PersonAvatar key={m.id} person={m} className="border-2 border-card" />)}
                        {people.length > 5 && <span className="pl-3 self-center text-xs text-muted-foreground">+{people.length - 5}</span>}
                    </div>
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <CalendarRange className="h-3.5 w-3.5 shrink-0" />
                        {format(project.startDate, "d MMM yyyy")}{project.endDate && ` to ${format(project.endDate, "d MMM yyyy")}`}
                    </span>
                </div>
            </div>
        </Link>
    );
}
