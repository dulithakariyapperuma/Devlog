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
                    description: string;
                    status: "active" | "completed";
                    start_date: string;
                    end_date: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    name: string;
                    description?: string;
                    status?: "active" | "completed";
                    start_date?: string;
                    end_date?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    description?: string;
                    status?: "active" | "completed";
                    start_date?: string;
                    end_date?: string | null;
                    updated_at?: string;
                };
                Relationships: [];
            };
            project_members: {
                Row: {
                    project_id: string;
                    member_id: string;
                };
                Insert: {
                    project_id: string;
                    member_id: string;
                };
                Update: {
                    project_id?: string;
                    member_id?: string;
                };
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
            remove_office_member: { Args: { member_id: string }; Returns: undefined };
        };
        Enums: { [_ in never]: never };
        CompositeTypes: { [_ in never]: never };
    };
}
