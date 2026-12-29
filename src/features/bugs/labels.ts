import type { BugPriority, BugSeverity, BugStatus } from "@/data/mockData";

/** In order, worst first. */
export const SEVERITIES: Record<BugSeverity, { label: string; badge: string; edge: string }> = {
    critical: { label: "Critical", badge: "bg-red-100 text-red-800", edge: "border-l-red-600" },
    high: { label: "High", badge: "bg-orange-100 text-orange-900", edge: "border-l-orange-500" },
    medium: { label: "Medium", badge: "bg-amber-100 text-amber-900", edge: "border-l-amber-400" },
    low: { label: "Low", badge: "bg-sky-100 text-sky-900", edge: "border-l-sky-400" },
};

/** In order, first to do first. */
export const PRIORITIES: Record<BugPriority, string> = { urgent: "Fix now", high: "Fix soon", normal: "Normal", low: "Can wait" };

export const STATUSES: Record<BugStatus, { label: string; badge: string }> = {
    open: { label: "Open", badge: "bg-red-100 text-red-800" },
    "in-review": { label: "In review", badge: "bg-amber-100 text-amber-900" },
    resolved: { label: "Fixed", badge: "bg-emerald-100 text-emerald-900" },
    closed: { label: "Closed", badge: "bg-muted text-muted-foreground" },
};
