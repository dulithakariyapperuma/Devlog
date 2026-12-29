import type { TeamMember } from "@/data/mockData";
import { avatarColor } from "@/lib/avatar";
import { cn } from "@/lib/utils";

/** A person's initials in their own colour. */
export default function PersonAvatar({ person, className }: { person: TeamMember; className?: string }) {
    return (
        <span
            title={person.name}
            className={cn(
                "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[9px] font-bold text-white",
                avatarColor(person.id),
                className
            )}
        >
            {person.avatar}
        </span>
    );
}
