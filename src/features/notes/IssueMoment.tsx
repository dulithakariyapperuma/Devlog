import { Link } from "react-router-dom";
import { format } from "date-fns";
import { ArrowRight, Bug, Layers, Paperclip } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import LinkedText from "@/components/LinkedText";
import PersonAvatar from "@/components/PersonAvatar";
import type { BugReport } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { SEVERITIES, STATUSES } from "@/features/bugs/labels";

const badge = "rounded-full px-2.5 py-0.5 text-[11px] font-semibold";

/**
 * An issue as it appears on the project's timeline: short, and pointing at the
 * Issues tab for the rest. The timeline is for reading the story, not for
 * working through it.
 */
export default function IssueMoment({ issue, side }: { issue: BugReport; side: "left" | "right" }) {
    const { everyone } = useAuth();
    const { links } = useWorkspace();
    const reporter = everyone.find((m) => m.id === issue.reportedById);
    const severity = SEVERITIES[issue.severity], status = STATUSES[issue.status];
    const attached = links.filter((l) => l.issueId === issue.id).length;

    return (
        <article className={`glass-card w-full rounded-2xl border-l-[3px] p-4 ${severity.edge} ${side === "left" ? "sm:text-left" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    <Bug className="h-3 w-3" /> Issue
                </span>
                <span className={`${badge} ${status.badge}`}>{status.label}</span>
                <span className={`${badge} ${severity.badge}`}>{severity.label}</span>
            </div>

            <h3 className="font-semibold leading-snug text-foreground break-words">{issue.title}</h3>

            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Layers className="h-3.5 w-3.5 shrink-0" /> {issue.module}</span>
                {attached > 0 && <span className="flex items-center gap-1">· <Paperclip className="h-3.5 w-3.5" /> {attached}</span>}
            </p>

            <LinkedText text={issue.description} className="mt-2 line-clamp-3 text-sm text-muted-foreground" />

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/60 pt-2.5">
                <span className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
                    {reporter
                        ? <><PersonAvatar person={reporter} className="h-5 w-5 text-[8px]" /> <span className="truncate">{reporter.name}</span></>
                        : <span className="truncate">Someone who left</span>}
                    <span className="shrink-0">· {format(issue.timestamp, "d MMM yyyy")}</span>
                </span>
                <Link
                    to={`/projects/${issue.projectId}/issues?issue=${issue.id}`}
                    className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    Open <ArrowRight className="h-3.5 w-3.5" />
                </Link>
            </div>
        </article>
    );
}
