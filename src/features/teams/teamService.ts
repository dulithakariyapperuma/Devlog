/**
 * teamService.ts
 * Groups of people in the office, such as Frontend or QA.
 */
import { done } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import type { Team } from "@/data/mockData";

export async function getTeams(): Promise<Team[]> {
    const { data, error } = await supabase.from("teams").select("id, name, team_members(person_id)").order("name");
    if (error) throw error;
    return data.map((row) => ({ id: row.id, name: row.name, personIds: row.team_members.map((m) => m.person_id) }));
}

export const saveTeam = (team: Team): Promise<void> =>
    done(supabase.rpc("save_team", { team: team.id, team_name: team.name, people: team.personIds }));

export const deleteTeam = (id: string): Promise<void> => done(supabase.from("teams").delete().eq("id", id));
