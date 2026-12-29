import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
    icon: LucideIcon;
    title: string;
    text?: string;
    /** Usually a button for the next step. */
    children?: ReactNode;
}

export default function EmptyState({ icon: Icon, title, text, children }: Props) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Icon className="h-10 w-10 text-muted-foreground/40" />
            <p className="font-semibold text-foreground">{title}</p>
            {text && <p className="max-w-sm text-sm text-muted-foreground">{text}</p>}
            {children}
        </div>
    );
}
