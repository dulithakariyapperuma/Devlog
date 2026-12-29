import type { ReactNode } from "react";

interface Props {
    title: string;
    /** Shown on the right of the title, such as a "See all" link. */
    action?: ReactNode;
    className?: string;
    children: ReactNode;
}

export default function Panel({ title, action, className = "", children }: Props) {
    return (
        <section className={`glass-card rounded-2xl p-5 ${className}`}>
            <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="font-semibold text-foreground">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}
