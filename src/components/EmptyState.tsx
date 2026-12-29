import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
    icon: LucideIcon;
    title: string;
    text?: string;
    /** True when this is all the page shows. */
    isPage?: boolean;
    /** Usually a button for the next step. */
    children?: ReactNode;
}

export default function EmptyState({ icon: Icon, title, text, isPage, children }: Props) {
    const Title = isPage ? "h1" : "h2";
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Icon className="h-10 w-10 text-muted-foreground/40" aria-hidden />
            <Title className="font-semibold text-foreground">{title}</Title>
            {text && <p className="max-w-sm text-sm text-muted-foreground">{text}</p>}
            {children}
        </div>
    );
}
