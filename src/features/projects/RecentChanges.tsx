import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/features/auth/AuthContext";
import PersonAvatar from "@/components/PersonAvatar";
import type { Project } from "@/data/mockData";
import type { Change } from "./activity";

/** Give it the projects to also show which one each change belongs to. */
export default function RecentChanges({ changes, projects }: { changes: Change[]; projects?: Project[] }) {
    const { everyone } = useAuth();
    if (changes.length === 0) return <p className="text-sm text-muted-foreground">Nothing yet.</p>;

    return (
        <ul className="space-y-3">
            {changes.map((change) => {
                const who = everyone.find((m) => m.id === change.whoId);
                const project = projects?.find((p) => p.id === change.projectId);
                return (
                    <li key={change.id} className="flex items-start gap-3 text-sm">
                        {who ? <PersonAvatar person={who} /> : <span className="h-7 w-7 shrink-0 rounded-full bg-muted" />}
                        <div className="min-w-0">
                            <p className="text-muted-foreground break-words">
                                <span className="font-medium text-foreground">{who?.name.split(" ")[0] ?? "Someone"}</span> {change.what}{" "}
                                <Link to={change.to} className="font-medium text-foreground hover:text-primary hover:underline underline-offset-2">{change.title}</Link>
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {project && `${project.name}, `}{formatDistanceToNow(change.at, { addSuffix: true })}
                            </p>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
