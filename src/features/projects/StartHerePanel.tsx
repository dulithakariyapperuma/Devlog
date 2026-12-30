import { useState } from "react";
import { useWorkspace } from "@/app/WorkspaceContext";
import FormModal from "@/components/FormModal";
import LinkedText from "@/components/LinkedText";
import Panel from "@/components/Panel";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Project } from "@/data/mockData";

/** What someone new has to do first. Everyone on the project can improve it. */
export default function StartHerePanel({ project }: { project: Project }) {
    const { saveStartHere } = useWorkspace();
    const [editing, setEditing] = useState(false);
    const [words, setWords] = useState("");
    const edit = () => { setWords(project.startHere); setEditing(true); };
    const linkStyle = "text-sm font-medium text-primary hover:underline underline-offset-2";

    return (
        <Panel title="Start here" action={project.startHere && <button onClick={edit} className={linkStyle}>Edit</button>}>
            {project.startHere
                ? <LinkedText text={project.startHere} />
                : <p className="text-sm text-muted-foreground">What does someone new have to do first? <button onClick={edit} className={linkStyle}>Write it down</button></p>}
            {editing && (
                <FormModal
                    title="Start here" text="The first things someone new needs: how to set it up, where the code is, who to ask."
                    action="Save" onSubmit={() => { saveStartHere(project.id, words.trim()); }} onClose={() => setEditing(false)}
                >
                    <div className="space-y-2">
                        <Label htmlFor="start-here">Text</Label>
                        <Textarea id="start-here" value={words} onChange={(e) => setWords(e.target.value)} rows={10} maxLength={20000} placeholder={"1. Get the code from https://github.com/…\n2. Run npm install, then npm run dev\n3. Ask the team for the staging access"} />
                        <p className="text-xs text-muted-foreground">Web addresses turn into links. Everyone on the project can read this, so passwords belong in Logins.</p>
                    </div>
                </FormModal>
            )}
        </Panel>
    );
}
