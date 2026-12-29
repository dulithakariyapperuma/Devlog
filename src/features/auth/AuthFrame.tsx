import type { ReactNode } from "react";
import { Terminal } from "lucide-react";
import Logo from "@/components/Logo";

/** The frame around the screens for signing in. */
export default function AuthFrame({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen flex">
            <aside aria-label="About DevLog" className="hidden lg:flex flex-col justify-between w-1/2 bg-gradient-to-br from-primary/90 via-primary to-indigo-700 p-12">
                <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
                        <Terminal className="h-5 w-5 text-white" />
                    </div>
                    <span className="text-2xl font-bold text-white">DevLog</span>
                </div>
                <div>
                    <p className="text-4xl font-bold text-white leading-tight mb-4">
                        Everything about a project,<br />in one place.
                    </p>
                    <p className="text-white/80 text-lg leading-relaxed">
                        Tasks and their steps, logins, files, notes and chat, open only to the people on the project.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {["Tasks with steps", "Shared logins", "Google Docs and Sheets", "Notes and guides", "Team chat"].map((f) => (
                        <span key={f} className="px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-medium">{f}</span>
                    ))}
                </div>
            </aside>
            <main className="flex-1 flex items-center justify-center p-6 sm:p-8 bg-background">
                <div className="w-full max-w-sm">
                    <Logo className="lg:hidden mb-8 justify-center" />
                    {children}
                </div>
            </main>
        </div>
    );
}
