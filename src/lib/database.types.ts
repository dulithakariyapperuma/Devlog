// TypeScript types for the schema in supabase/migrations.
// You can regenerate this file by running:
//   npx supabase gen types typescript --project-id <your-project-ref> > src/lib/database.types.ts

export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string;
                    name: string;
                    avatar: string;
                    status: "online" | "away" | "offline";
                    role: string;
                    email: string;
                    created_at: string;
                };
                Insert: {
                    id: string;
                    name: string;
                    avatar?: string;
                    status?: "online" | "away" | "offline";
                    role?: string;
                    email: string;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    avatar?: string;
                    status?: "online" | "away" | "offline";
                    role?: string;
                    email?: string;
                    created_at?: string;
                };
                Relationships: [];
            };
            projects: {
                Row: {
                    id: string;
                    name: string;
                    client: string;
                    description: string;
                    status: "active" | "paused" | "completed";
                    start_date: string;
                    end_date: string | null;
                    start_here: string;
                    chat_link: string;
                    created_at: string;
                    updated_at: string;
                };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            project_members: {
                Row: { project_id: string; member_id: string; is_lead: boolean };
                Insert: never;
                Update: never;
                Relationships: [
                    {
                        foreignKeyName: "project_members_project_id_fkey";
                        columns: ["project_id"];
                        isOneToOne: false;
                        referencedRelation: "projects";
                        referencedColumns: ["id"];
                    },
                ];
            };
            tasks: {
                Row: {
                    id: string;
                    project_id: string;
                    title: string;
                    details: string;
                    status: "todo" | "in-progress" | "done";
                    assignee_id: string | null;
                    due_date: string | null;
                    created_by_id: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    title: string;
                    details?: string;
                    status?: "todo" | "in-progress" | "done";
                    assignee_id?: string | null;
                    due_date?: string | null;
                };
                Update: {
                    title?: string;
                    details?: string;
                    status?: "todo" | "in-progress" | "done";
                    assignee_id?: string | null;
                    due_date?: string | null;
                };
                Relationships: [];
            };
            task_steps: {
                Row: {
                    id: string;
                    task_id: string;
                    project_id: string;
                    position: number;
                    text: string;
                    done: boolean;
                    done_by_id: string | null;
                    done_at: string | null;
                };
                Insert: { id?: string; task_id: string; project_id: string; position: number; text: string };
                Update: { position?: number; text?: string; done?: boolean };
                Relationships: [
                    {
                        foreignKeyName: "task_steps_task_id_project_id_fkey";
                        columns: ["task_id", "project_id"];
                        isOneToOne: false;
                        referencedRelation: "tasks";
                        referencedColumns: ["id", "project_id"];
                    },
                ];
            };
            task_needs: {
                Row: {
                    id: string;
                    task_id: string;
                    project_id: string;
                    link_id: string | null;
                    entry_id: string | null;
                    login_id: string | null;
                };
                Insert: {
                    id?: string;
                    task_id: string;
                    project_id: string;
                    link_id?: string | null;
                    entry_id?: string | null;
                    login_id?: string | null;
                };
                Update: never;
                Relationships: [
                    {
                        foreignKeyName: "task_needs_task_id_project_id_fkey";
                        columns: ["task_id", "project_id"];
                        isOneToOne: false;
                        referencedRelation: "tasks";
                        referencedColumns: ["id", "project_id"];
                    },
                ];
            };
            links: {
                Row: {
                    id: string;
                    project_id: string;
                    title: string;
                    url: string;
                    pinned: boolean;
                    added_by_id: string | null;
                    issue_id: string | null;
                    created_at: string;
                };
                Insert: { id?: string; project_id: string; title: string; url: string; pinned?: boolean; issue_id?: string | null };
                Update: { title?: string; url?: string; pinned?: boolean; issue_id?: string | null };
                Relationships: [];
            };
            solution_entries: {
                Row: {
                    id: string;
                    project_id: string;
                    author_id: string;
                    status: "resolved" | "in-progress";
                    title: string;
                    module: string;
                    error_message: string | null;
                    explanation: string;
                    code_snippet: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    author_id: string;
                    status?: "resolved" | "in-progress";
                    title: string;
                    module: string;
                    error_message?: string | null;
                    explanation: string;
                    code_snippet?: string | null;
                    created_at?: string;
                };
                Update: {
                    status?: "resolved" | "in-progress";
                    title?: string;
                    module?: string;
                    error_message?: string | null;
                    explanation?: string;
                    code_snippet?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "solution_entries_project_id_fkey";
                        columns: ["project_id"];
                        isOneToOne: false;
                        referencedRelation: "projects";
                        referencedColumns: ["id"];
                    },
                ];
            };
            bug_reports: {
                Row: {
                    id: string;
                    title: string;
                    description: string;
                    steps_to_reproduce: string | null;
                    expected_behavior: string | null;
                    actual_behavior: string | null;
                    severity: "critical" | "high" | "medium" | "low";
                    priority: "urgent" | "high" | "normal" | "low";
                    status: "open" | "in-review" | "resolved" | "closed";
                    project_id: string;
                    module: string;
                    assignee_id: string | null;
                    reported_by_id: string;
                    screenshot_note: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    title: string;
                    description: string;
                    steps_to_reproduce?: string | null;
                    expected_behavior?: string | null;
                    actual_behavior?: string | null;
                    severity?: "critical" | "high" | "medium" | "low";
                    priority?: "urgent" | "high" | "normal" | "low";
                    status?: "open" | "in-review" | "resolved" | "closed";
                    project_id: string;
                    module: string;
                    assignee_id?: string | null;
                    reported_by_id: string;
                    screenshot_note?: string | null;
                };
                Update: {
                    title?: string;
                    description?: string;
                    steps_to_reproduce?: string | null;
                    expected_behavior?: string | null;
                    actual_behavior?: string | null;
                    severity?: "critical" | "high" | "medium" | "low";
                    priority?: "urgent" | "high" | "normal" | "low";
                    status?: "open" | "in-review" | "resolved" | "closed";
                    module?: string;
                    assignee_id?: string | null;
                    screenshot_note?: string | null;
                    updated_at?: string;
                };
                Relationships: [];
            };
            locked_notes: {
                Row: {
                    id: string;
                    office_id: string;
                    project_id: string;
                    author_id: string;
                    title: string;
                    salt: string;
                    iv: string;
                    body: string;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    office_id?: string;
                    project_id: string;
                    author_id?: string;
                    title: string;
                    salt: string;
                    iv: string;
                    body: string;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    title?: string;
                    salt?: string;
                    iv?: string;
                    body?: string;
                };
                Relationships: [];
            };
            chat_messages: {
                Row: {
                    id: string;
                    project_id: string;
                    author_id: string;
                    text: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    author_id: string;
                    text: string;
                    created_at?: string;
                };
                Update: {
                    text?: string;
                };
                Relationships: [];
            };
            offices: {
                Row: { id: string; name: string; created_at: string };
                Insert: never;
                Update: { name?: string };
                Relationships: [];
            };
            office_members: {
                Row: {
                    office_id: string;
                    user_id: string;
                    is_admin: boolean;
                    joined_at: string;
                    removed_at: string | null;
                };
                Insert: never;
                Update: never;
                Relationships: [
                    {
                        foreignKeyName: "office_members_office_id_fkey";
                        columns: ["office_id"];
                        isOneToOne: false;
                        referencedRelation: "offices";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "office_members_user_id_fkey";
                        columns: ["user_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            office_invites: {
                Row: { office_id: string; code: string; expires_at: string };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            guides: {
                Row: {
                    id: string;
                    project_id: string;
                    title: string;
                    details: string;
                    steps: string[];
                    created_by_id: string | null;
                    created_at: string;
                };
                Insert: { id?: string; project_id: string; title: string; details?: string; steps: string[] };
                Update: { title?: string; details?: string; steps?: string[] };
                Relationships: [];
            };
            logins: {
                Row: {
                    id: string;
                    project_id: string;
                    name: string;
                    url: string;
                    kind: "test" | "staging" | "live";
                    for_everyone: boolean;
                    password_changed_at: string;
                    change_by: string | null;
                    change_reason: string;
                    created_by_id: string | null;
                    created_at: string;
                };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            login_access: {
                Row: { login_id: string; project_id: string; person_id: string; added_by_id: string | null; added_at: string };
                Insert: never;
                Update: never;
                Relationships: [
                    {
                        foreignKeyName: "login_access_login_id_project_id_fkey";
                        columns: ["login_id", "project_id"];
                        isOneToOne: false;
                        referencedRelation: "logins";
                        referencedColumns: ["id", "project_id"];
                    },
                ];
            };
            login_history: {
                Row: {
                    id: string;
                    project_id: string;
                    login_id: string;
                    login_name: string;
                    person_id: string | null;
                    action: "created" | "opened" | "changed" | "deleted" | "shared" | "unshared" | "shared-all" | "unshared-all";
                    about_id: string | null;
                    created_at: string;
                };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            teams: {
                Row: { id: string; office_id: string; name: string; created_at: string };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            team_members: {
                Row: { team_id: string; person_id: string };
                Insert: never;
                Update: never;
                Relationships: [
                    {
                        foreignKeyName: "team_members_team_id_fkey";
                        columns: ["team_id"];
                        isOneToOne: false;
                        referencedRelation: "teams";
                        referencedColumns: ["id"];
                    },
                ];
            };
            notifications: {
                Row: {
                    id: string;
                    office_id: string;
                    person_id: string;
                    actor_id: string | null;
                    kind: "task-given" | "task-done" | "bug-given" | "bug-fixed" | "project-added"
                        | "made-admin" | "two-step-reset";
                    project_id: string | null;
                    item_id: string | null;
                    title: string;
                    created_at: string;
                    read_at: string | null;
                };
                Insert: never;
                Update: { read_at?: string };
                Relationships: [];
            };
        };
        Views: { [_ in never]: never };
        Functions: {
            create_office: { Args: { office_name: string }; Returns: string };
            join_office: { Args: { invite_code: string }; Returns: string };
            renew_office_invite: {
                Args: Record<string, never>;
                Returns: { office_id: string; code: string; expires_at: string };
            };
            save_project: {
                Args: {
                    project: string;
                    project_name: string;
                    project_client: string;
                    project_description: string;
                    project_status: "active" | "paused" | "completed";
                    starts: string;
                    ends: string | null;
                    leads: string[];
                    people: string[];
                };
                Returns: undefined;
            };
            save_start_here: { Args: { project: string; words: string }; Returns: undefined };
            save_chat_link: { Args: { project: string; link: string }; Returns: undefined };
            remove_office_member: { Args: { member_id: string; hand_over_to?: string | null }; Returns: undefined };
            leave_office: { Args: Record<string, never>; Returns: undefined };
            set_office_admin: { Args: { member_id: string; make_admin: boolean }; Returns: undefined };
            reset_two_step: { Args: { member_id: string }; Returns: undefined };
            save_team: { Args: { team: string; team_name: string; people: string[] }; Returns: undefined };
            save_login: {
                Args: {
                    login: string;
                    project: string;
                    login_name: string;
                    login_url: string;
                    login_kind: "test" | "staging" | "live";
                    reminder: string | null;
                    secret: { username: string; password: string; notes: string };
                    everyone?: boolean;
                    people?: string[];
                };
                Returns: undefined;
            };
            set_login_people: { Args: { login: string; everyone: boolean; people: string[] }; Returns: undefined };
            open_login: { Args: { login: string }; Returns: Json };
            delete_login: { Args: { login: string }; Returns: undefined };
            ask_for_login: { Args: { login: string }; Returns: undefined };
            logins_known_by: {
                Args: { person: string };
                Returns: { login_id: string; project_id: string; login_name: string; project_name: string; last_opened: string }[];
            };
        };
        Enums: { [_ in never]: never };
        CompositeTypes: { [_ in never]: never };
    };
}
