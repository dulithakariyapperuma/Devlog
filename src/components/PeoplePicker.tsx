import type { TeamMember } from "@/data/mockData";
import { Checkbox } from "@/components/ui/checkbox";
import PersonAvatar from "./PersonAvatar";

interface Props {
    people: TeamMember[];
    selected: string[];
    onChange: (ids: string[]) => void;
    /** Always chosen, and can't be taken off. */
    lockedId?: string;
}

export default function PeoplePicker({ people, selected, onChange, lockedId }: Props) {
    return (
        <ul className="space-y-1.5">
            {people.map((m) => {
                const on = selected.includes(m.id) || m.id === lockedId;
                return (
                    <li key={m.id}>
                        <label className={`flex items-center gap-3 px-3 py-2 rounded-lg border cursor-pointer ${on ? "border-primary/50 bg-primary/5" : "border-border"}`}>
                            <Checkbox
                                checked={on} disabled={m.id === lockedId}
                                onCheckedChange={(v) => onChange(v === true ? [...selected, m.id] : selected.filter((id) => id !== m.id))}
                            />
                            <PersonAvatar person={m} />
                            <span className="min-w-0">
                                <span className="block text-sm font-medium text-foreground truncate">{m.name}</span>
                                <span className="block text-[11px] text-muted-foreground truncate">{m.role}</span>
                            </span>
                        </label>
                    </li>
                );
            })}
        </ul>
    );
}
