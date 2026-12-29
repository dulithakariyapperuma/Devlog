import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import ConfirmDelete from "@/components/ConfirmDelete";
import FormModal from "@/components/FormModal";
import Panel from "@/components/Panel";
import PeoplePicker from "@/components/PeoplePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Team } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";

function TeamFormModal({ team, onClose }: { team?: Team; onClose: () => void }) {
    const { allMembers } = useAuth();
    const { teams, saveTeam } = useWorkspace();
    const [name, setName] = useState(team?.name ?? "");
    const [personIds, setPersonIds] = useState(team?.personIds ?? []);
    const taken = teams.some((t) => t.id !== team?.id && t.name.toLowerCase() === name.trim().toLowerCase());

    return (
        <FormModal
            title={team ? "Edit team" : "New team"} text="A team is a shortcut: you can add all its people to a project at once. It doesn't open any projects by itself."
            action="Save" disabled={!name.trim() || taken} onClose={onClose}
            onSubmit={() => { saveTeam({ id: team?.id ?? crypto.randomUUID(), name: name.trim(), personIds }); }}
        >
            <div className="space-y-2">
                <Label htmlFor="team-name">Name</Label>
                <Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Frontend, QA or Colombo office" />
                {taken && <p className="text-xs text-destructive">There is already a team with this name.</p>}
            </div>
            <fieldset>
                <legend className="text-sm font-medium mb-2">People</legend>
                <PeoplePicker people={allMembers} selected={personIds} onChange={setPersonIds} />
            </fieldset>
        </FormModal>
    );
}

/** For admins: the office's teams. */
export default function TeamsPanel() {
    const { allMembers } = useAuth();
    const { teams, deleteTeam } = useWorkspace();
    const [editing, setEditing] = useState<Team | "new" | null>(null);
    const [deleting, setDeleting] = useState<Team | null>(null);

    return (
        <Panel title="Teams">
            {teams.length === 0 && <p className="text-sm text-muted-foreground mb-4">Group people, such as Frontend or QA, and add the whole team to a project at once.</p>}
            <ul className="divide-y divide-border/60 mb-4">
                {teams.map((team) => (
                    <li key={team.id} className="flex items-center gap-2 py-2">
                        <span className="flex-1 min-w-0">
                            <span className="block text-sm font-medium text-foreground truncate">{team.name}</span>
                            <span className="block text-xs text-muted-foreground truncate">
                                {allMembers.filter((m) => team.personIds.includes(m.id)).map((m) => m.name.split(" ")[0]).join(", ") || "Nobody yet"}
                            </span>
                        </span>
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${team.name}`} onClick={() => setEditing(team)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Delete ${team.name}`} onClick={() => setDeleting(team)}><Trash2 className="h-4 w-4" /></Button>
                    </li>
                ))}
            </ul>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> New team</Button>

            {editing && <TeamFormModal team={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
            <ConfirmDelete
                open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title={`Delete the team ${deleting?.name}?`} text="Its people stay in the office and on their projects."
                onConfirm={() => { if (deleting) deleteTeam(deleting.id); }}
            />
        </Panel>
    );
}
