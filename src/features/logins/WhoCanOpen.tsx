import PeoplePicker from "@/components/PeoplePicker";
import type { TeamMember } from "@/data/mockData";

interface Props {
    people: TeamMember[];
    selected: string[];
    everyone: boolean;
    onSelected: (ids: string[]) => void;
    onEveryone: (everyone: boolean) => void;
    lockedId?: string;
}

/** The choice between some people and everyone on the project. */
export default function WhoCanOpen({ people, selected, everyone, onSelected, onEveryone, lockedId }: Props) {
    const choice = (value: boolean, title: string, text: string) => (
        <label className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${everyone === value ? "border-primary/50 bg-primary/5" : "border-border"}`}>
            <input type="radio" name="who-can-open" checked={everyone === value} onChange={() => onEveryone(value)} className="mt-1 accent-[hsl(var(--primary))]" />
            <span>
                <span className="block text-sm font-medium text-foreground">{title}</span>
                <span className="block text-xs text-muted-foreground">{text}</span>
            </span>
        </label>
    );
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium mb-2">Who can open it?</legend>
            {choice(false, "Only the people I choose", "Best for live systems and anything with money or client data.")}
            {choice(true, "Everyone on this project", "Also people who are added to the project later.")}
            {!everyone && <div className="pt-1"><PeoplePicker people={people} selected={selected} onChange={onSelected} lockedId={lockedId} /></div>}
        </fieldset>
    );
}
