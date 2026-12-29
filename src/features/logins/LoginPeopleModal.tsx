import { useState } from "react";
import { useWorkspace } from "@/app/WorkspaceContext";
import FormModal from "@/components/FormModal";
import Notice from "@/components/Notice";
import type { Login, Project } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import WhoCanOpen from "./WhoCanOpen";

/** For the project lead and office admins. */
export default function LoginPeopleModal({ login, project, onClose }: { login: Login; project: Project; onClose: () => void }) {
    const { allMembers } = useAuth();
    const { setLoginPeople } = useWorkspace();
    const [selected, setSelected] = useState(login.personIds);
    const [everyone, setEveryone] = useState(login.forEveryone);
    const removed = !everyone && login.personIds.some((id) => !selected.includes(id));

    return (
        <FormModal
            title={`Who can open ${login.name}?`} text="They get a notification. The history shows every change you make here."
            action="Save" disabled={!everyone && selected.length === 0}
            onSubmit={() => setLoginPeople(login, everyone, selected)} onClose={onClose}
        >
            <WhoCanOpen
                people={allMembers.filter((m) => project.memberIds.includes(m.id) || m.isAdmin || login.personIds.includes(m.id))}
                selected={selected} everyone={everyone} onSelected={setSelected} onEveryone={setEveryone}
            />
            {removed && <Notice>Someone you take off may still remember the password. Change it as well if that matters.</Notice>}
        </FormModal>
    );
}
