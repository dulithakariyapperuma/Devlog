import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

const LOOKS = {
    error: { icon: AlertCircle, className: "text-red-700 bg-red-500/10 border-red-500/20" },
    success: { icon: CheckCircle2, className: "text-emerald-800 bg-emerald-500/10 border-emerald-500/20" },
    warning: { icon: AlertTriangle, className: "text-amber-900 bg-amber-500/10 border-amber-500/30" },
    info: { icon: Info, className: "text-foreground bg-primary/5 border-primary/20" },
};

/** A short message next to what it is about. Screen readers say it when it appears. */
export default function Notice({ kind = "info", className = "", children }: { kind?: keyof typeof LOOKS; className?: string; children: ReactNode }) {
    const { icon: Icon, className: look } = LOOKS[kind];
    return (
        <div role={kind === "error" || kind === "warning" ? "alert" : "status"} className={`flex items-start gap-2.5 text-sm border rounded-lg px-3 py-2.5 ${look} ${className}`}>
            <Icon className="h-4 w-4 mt-0.5 shrink-0" />
            <div className="min-w-0 break-words">{children}</div>
        </div>
    );
}
