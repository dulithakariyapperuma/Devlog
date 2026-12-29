import { Terminal } from "lucide-react";

export default function Logo({ className = "" }: { className?: string }) {
    return (
        <div className={`flex items-center gap-2 ${className}`}>
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <Terminal className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">DevLog</span>
        </div>
    );
}
