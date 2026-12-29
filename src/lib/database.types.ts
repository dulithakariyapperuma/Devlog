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
                };
                Insert: {
                    id?: string;
                    task_id: string;
                    project_id: string;
                    link_id?: string | null;
                    entry_id?: string | null;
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
                    added_by_id: string | null;
                    created_at: string;
                };
                Insert: { id?: string; project_id: string; title: string; url: string };
                Update: { title?: string; url?: string };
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
            direct_messages: {
                Row: {
                    id: string;
                    office_id: string;
                    sender_id: string;
                    recipient_id: string;
                    text: string;
                    created_at: string;
                    read_at: string | null;
                };
                Insert: { sender_id: string; recipient_id: string; text: string };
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
            remove_office_member: { Args: { member_id: string }; Returns: undefined };
        };
        Enums: { [_ in never]: never };
        CompositeTypes: { [_ in never]: never };
    };
}
