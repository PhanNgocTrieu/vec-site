export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export type Database = {
    public: {
        Tables: {
            accounting_period_events: {
                Row: {
                    action: string;
                    actor_id: string | null;
                    at: string;
                    id: string;
                    month: string;
                    reason: string | null;
                };
                ComputedFields: never;
                Insert: {
                    action: string;
                    actor_id?: string | null;
                    at?: string;
                    id?: string;
                    month: string;
                    reason?: string | null;
                };
                Update: {
                    action?: string;
                    actor_id?: string | null;
                    at?: string;
                    id?: string;
                    month?: string;
                    reason?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "accounting_period_events_actor_id_fkey";
                        columns: ["actor_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "accounting_period_events_month_fkey";
                        columns: ["month"];
                        isOneToOne: false;
                        referencedRelation: "accounting_periods";
                        referencedColumns: ["month"];
                    },
                ];
            };
            accounting_periods: {
                Row: {
                    closed_at: string | null;
                    closed_by: string | null;
                    month: string;
                };
                ComputedFields: never;
                Insert: {
                    closed_at?: string | null;
                    closed_by?: string | null;
                    month: string;
                };
                Update: {
                    closed_at?: string | null;
                    closed_by?: string | null;
                    month?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "accounting_periods_closed_by_fkey";
                        columns: ["closed_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            attendance_marks: {
                Row: {
                    marked_at: string;
                    marked_by: string | null;
                    person_id: string;
                    roll_id: string;
                };
                ComputedFields: never;
                Insert: {
                    marked_at?: string;
                    marked_by?: string | null;
                    person_id: string;
                    roll_id: string;
                };
                Update: {
                    marked_at?: string;
                    marked_by?: string | null;
                    person_id?: string;
                    roll_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "attendance_marks_marked_by_fkey";
                        columns: ["marked_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "attendance_marks_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "attendance_marks_roll_id_fkey";
                        columns: ["roll_id"];
                        isOneToOne: false;
                        referencedRelation: "attendance_rolls";
                        referencedColumns: ["id"];
                    },
                ];
            };
            attendance_rolls: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    group_id: string;
                    id: string;
                    meeting_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    group_id: string;
                    id?: string;
                    meeting_id: string;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    group_id?: string;
                    id?: string;
                    meeting_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "attendance_rolls_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "attendance_rolls_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "attendance_rolls_meeting_id_fkey";
                        columns: ["meeting_id"];
                        isOneToOne: false;
                        referencedRelation: "meetings";
                        referencedColumns: ["id"];
                    },
                ];
            };
            attendance_settings: {
                Row: {
                    id: boolean;
                    start_date: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    id?: boolean;
                    start_date?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: boolean;
                    start_date?: string;
                    updated_at?: string;
                };
                Relationships: [];
            };
            board_roles: {
                Row: {
                    archived_at: string | null;
                    board_id: string;
                    created_at: string;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    board_id: string;
                    created_at?: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    board_id?: string;
                    created_at?: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "board_roles_board_id_fkey";
                        columns: ["board_id"];
                        isOneToOne: false;
                        referencedRelation: "boards";
                        referencedColumns: ["id"];
                    },
                ];
            };
            board_terms: {
                Row: {
                    board_role_id: string;
                    created_at: string;
                    ended_on: string | null;
                    id: string;
                    person_id: string;
                    reports_to_person_id: string | null;
                    started_on: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    board_role_id: string;
                    created_at?: string;
                    ended_on?: string | null;
                    id?: string;
                    person_id: string;
                    reports_to_person_id?: string | null;
                    started_on?: string;
                    updated_at?: string;
                };
                Update: {
                    board_role_id?: string;
                    created_at?: string;
                    ended_on?: string | null;
                    id?: string;
                    person_id?: string;
                    reports_to_person_id?: string | null;
                    started_on?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "board_terms_board_role_id_fkey";
                        columns: ["board_role_id"];
                        isOneToOne: false;
                        referencedRelation: "board_roles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "board_terms_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "board_terms_reports_to_person_id_fkey";
                        columns: ["reports_to_person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                ];
            };
            boards: {
                Row: {
                    archived_at: string | null;
                    created_at: string;
                    id: string;
                    include_board_id: string | null;
                    include_group_deputies: boolean;
                    include_group_leads: boolean;
                    name_en: string | null;
                    name_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    created_at?: string;
                    id?: string;
                    include_board_id?: string | null;
                    include_group_deputies?: boolean;
                    include_group_leads?: boolean;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    created_at?: string;
                    id?: string;
                    include_board_id?: string | null;
                    include_group_deputies?: boolean;
                    include_group_leads?: boolean;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "boards_include_board_id_fkey";
                        columns: ["include_board_id"];
                        isOneToOne: false;
                        referencedRelation: "boards";
                        referencedColumns: ["id"];
                    },
                ];
            };
            contact_rate_limit: {
                Row: {
                    created_at: string;
                    id: number;
                    sent: boolean;
                    source_hash: string;
                    submission_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: never;
                    sent?: boolean;
                    source_hash: string;
                    submission_id: string;
                };
                Update: {
                    created_at?: string;
                    id?: never;
                    sent?: boolean;
                    source_hash?: string;
                    submission_id?: string;
                };
                Relationships: [];
            };
            event_registration_attempts: {
                Row: {
                    created_at: string;
                    id: number;
                    source_hash: string;
                    submission_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: never;
                    source_hash: string;
                    submission_id: string;
                };
                Update: {
                    created_at?: string;
                    id?: never;
                    source_hash?: string;
                    submission_id?: string;
                };
                Relationships: [];
            };
            event_registrations: {
                Row: {
                    answers: NonNullable<Json>;
                    attended_at: string | null;
                    consent_on: string | null;
                    created_at: string;
                    created_by: string | null;
                    email: string | null;
                    event_id: string;
                    full_name: string | null;
                    guests: number;
                    id: string;
                    phone: string | null;
                    purged_at: string | null;
                    source: string;
                    status: string;
                    submission_id: string | null;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    answers?: NonNullable<Json>;
                    attended_at?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    email?: string | null;
                    event_id: string;
                    full_name?: string | null;
                    guests?: number;
                    id?: string;
                    phone?: string | null;
                    purged_at?: string | null;
                    source: string;
                    status: string;
                    submission_id?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    answers?: NonNullable<Json>;
                    attended_at?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    email?: string | null;
                    event_id?: string;
                    full_name?: string | null;
                    guests?: number;
                    id?: string;
                    phone?: string | null;
                    purged_at?: string | null;
                    source?: string;
                    status?: string;
                    submission_id?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "event_registrations_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "event_registrations_event_id_fkey";
                        columns: ["event_id"];
                        isOneToOne: false;
                        referencedRelation: "events";
                        referencedColumns: ["id"];
                    },
                ];
            };
            events: {
                Row: {
                    cancelled_at: string | null;
                    capacity: number | null;
                    created_at: string;
                    created_by: string | null;
                    description_en: string | null;
                    description_vi: string | null;
                    ends_at: string | null;
                    group_id: string | null;
                    id: string;
                    is_public: boolean;
                    location: string | null;
                    published_at: string | null;
                    questions: NonNullable<Json>;
                    registration_deadline: string | null;
                    registration_enabled: boolean;
                    slug: string;
                    starts_at: string;
                    title_en: string | null;
                    title_vi: string | null;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    cancelled_at?: string | null;
                    capacity?: number | null;
                    created_at?: string;
                    created_by?: string | null;
                    description_en?: string | null;
                    description_vi?: string | null;
                    ends_at?: string | null;
                    group_id?: string | null;
                    id?: string;
                    is_public?: boolean;
                    location?: string | null;
                    published_at?: string | null;
                    questions?: NonNullable<Json>;
                    registration_deadline?: string | null;
                    registration_enabled?: boolean;
                    slug: string;
                    starts_at: string;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    cancelled_at?: string | null;
                    capacity?: number | null;
                    created_at?: string;
                    created_by?: string | null;
                    description_en?: string | null;
                    description_vi?: string | null;
                    ends_at?: string | null;
                    group_id?: string | null;
                    id?: string;
                    is_public?: boolean;
                    location?: string | null;
                    published_at?: string | null;
                    questions?: NonNullable<Json>;
                    registration_deadline?: string | null;
                    registration_enabled?: boolean;
                    slug?: string;
                    starts_at?: string;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "events_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "events_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                ];
            };
            expense_requests: {
                Row: {
                    amount_estimate: number;
                    attachment_path: string | null;
                    created_at: string;
                    group_id: string | null;
                    id: string;
                    paid_at: string | null;
                    paid_by: string | null;
                    purpose: string;
                    reject_reason: string | null;
                    requested_by: string | null;
                    reviewed_at: string | null;
                    reviewed_by: string | null;
                    status: string;
                    transaction_id: string | null;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    amount_estimate: number;
                    attachment_path?: string | null;
                    created_at?: string;
                    group_id?: string | null;
                    id?: string;
                    paid_at?: string | null;
                    paid_by?: string | null;
                    purpose: string;
                    reject_reason?: string | null;
                    requested_by?: string | null;
                    reviewed_at?: string | null;
                    reviewed_by?: string | null;
                    status?: string;
                    transaction_id?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    amount_estimate?: number;
                    attachment_path?: string | null;
                    created_at?: string;
                    group_id?: string | null;
                    id?: string;
                    paid_at?: string | null;
                    paid_by?: string | null;
                    purpose?: string;
                    reject_reason?: string | null;
                    requested_by?: string | null;
                    reviewed_at?: string | null;
                    reviewed_by?: string | null;
                    status?: string;
                    transaction_id?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "expense_requests_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "expense_requests_paid_by_fkey";
                        columns: ["paid_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "expense_requests_requested_by_fkey";
                        columns: ["requested_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "expense_requests_reviewed_by_fkey";
                        columns: ["reviewed_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "expense_requests_transaction_id_fkey";
                        columns: ["transaction_id"];
                        isOneToOne: false;
                        referencedRelation: "finance_transactions";
                        referencedColumns: ["id"];
                    },
                ];
            };
            finance_categories: {
                Row: {
                    archived_at: string | null;
                    created_at: string;
                    direction: string;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    created_at?: string;
                    direction: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    created_at?: string;
                    direction?: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            finance_report_comments: {
                Row: {
                    author_id: string | null;
                    body: string;
                    created_at: string;
                    edited_at: string | null;
                    id: string;
                    month: string;
                };
                ComputedFields: never;
                Insert: {
                    author_id?: string | null;
                    body: string;
                    created_at?: string;
                    edited_at?: string | null;
                    id?: string;
                    month: string;
                };
                Update: {
                    author_id?: string | null;
                    body?: string;
                    created_at?: string;
                    edited_at?: string | null;
                    id?: string;
                    month?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "finance_report_comments_author_id_fkey";
                        columns: ["author_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            finance_report_reviews: {
                Row: {
                    id: string;
                    month: string;
                    reviewed_at: string;
                    reviewer_id: string | null;
                };
                ComputedFields: never;
                Insert: {
                    id?: string;
                    month: string;
                    reviewed_at?: string;
                    reviewer_id?: string | null;
                };
                Update: {
                    id?: string;
                    month?: string;
                    reviewed_at?: string;
                    reviewer_id?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "finance_report_reviews_reviewer_id_fkey";
                        columns: ["reviewer_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            finance_settings: {
                Row: {
                    id: boolean;
                    treasury_group_id: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    id?: boolean;
                    treasury_group_id?: string | null;
                    updated_at?: string;
                };
                Update: {
                    id?: boolean;
                    treasury_group_id?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "finance_settings_treasury_group_id_fkey";
                        columns: ["treasury_group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                ];
            };
            finance_transactions: {
                Row: {
                    account_id: string;
                    amount: number;
                    attachment_path: string | null;
                    category_id: string | null;
                    created_at: string;
                    created_by: string | null;
                    description: string | null;
                    donor_person_id: string | null;
                    fund_id: string;
                    id: string;
                    kind: string;
                    occurred_on: string;
                    offering_count_id: string | null;
                    transfer_id: string | null;
                    updated_at: string;
                    version: number;
                    void_reason: string | null;
                    voided_at: string | null;
                    voided_by: string | null;
                };
                ComputedFields: never;
                Insert: {
                    account_id: string;
                    amount: number;
                    attachment_path?: string | null;
                    category_id?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    donor_person_id?: string | null;
                    fund_id: string;
                    id?: string;
                    kind: string;
                    occurred_on: string;
                    offering_count_id?: string | null;
                    transfer_id?: string | null;
                    updated_at?: string;
                    version?: number;
                    void_reason?: string | null;
                    voided_at?: string | null;
                    voided_by?: string | null;
                };
                Update: {
                    account_id?: string;
                    amount?: number;
                    attachment_path?: string | null;
                    category_id?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    donor_person_id?: string | null;
                    fund_id?: string;
                    id?: string;
                    kind?: string;
                    occurred_on?: string;
                    offering_count_id?: string | null;
                    transfer_id?: string | null;
                    updated_at?: string;
                    version?: number;
                    void_reason?: string | null;
                    voided_at?: string | null;
                    voided_by?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "finance_transactions_account_id_fkey";
                        columns: ["account_id"];
                        isOneToOne: false;
                        referencedRelation: "money_accounts";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_category_id_fkey";
                        columns: ["category_id"];
                        isOneToOne: false;
                        referencedRelation: "finance_categories";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_donor_person_id_fkey";
                        columns: ["donor_person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_fund_id_fkey";
                        columns: ["fund_id"];
                        isOneToOne: false;
                        referencedRelation: "funds";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_offering_count_id_fkey";
                        columns: ["offering_count_id"];
                        isOneToOne: false;
                        referencedRelation: "offering_counts";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "finance_transactions_voided_by_fkey";
                        columns: ["voided_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            funds: {
                Row: {
                    archived_at: string | null;
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    receives_offerings: boolean;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    receives_offerings?: boolean;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    receives_offerings?: boolean;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            group_comments: {
                Row: {
                    author_id: string;
                    body: string;
                    created_at: string;
                    group_id: string;
                    id: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    author_id?: string;
                    body: string;
                    created_at?: string;
                    group_id: string;
                    id?: string;
                    updated_at?: string;
                };
                Update: {
                    author_id?: string;
                    body?: string;
                    created_at?: string;
                    group_id?: string;
                    id?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "group_comments_author_id_fkey";
                        columns: ["author_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "group_comments_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                ];
            };
            group_members: {
                Row: {
                    created_at: string;
                    ended_on: string | null;
                    group_id: string;
                    id: string;
                    person_id: string;
                    role: string;
                    started_on: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    ended_on?: string | null;
                    group_id: string;
                    id?: string;
                    person_id: string;
                    role: string;
                    started_on?: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    ended_on?: string | null;
                    group_id?: string;
                    id?: string;
                    person_id?: string;
                    role?: string;
                    started_on?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "group_members_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "group_members_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                ];
            };
            groups: {
                Row: {
                    archived_at: string | null;
                    created_at: string;
                    description: string | null;
                    id: string;
                    kind: string;
                    meeting_end: string | null;
                    meeting_start: string | null;
                    meeting_weekday: number | null;
                    name_en: string | null;
                    name_vi: string | null;
                    reports_to_person_id: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    created_at?: string;
                    description?: string | null;
                    id?: string;
                    kind: string;
                    meeting_end?: string | null;
                    meeting_start?: string | null;
                    meeting_weekday?: number | null;
                    name_en?: string | null;
                    name_vi?: string | null;
                    reports_to_person_id?: string | null;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    created_at?: string;
                    description?: string | null;
                    id?: string;
                    kind?: string;
                    meeting_end?: string | null;
                    meeting_start?: string | null;
                    meeting_weekday?: number | null;
                    name_en?: string | null;
                    name_vi?: string | null;
                    reports_to_person_id?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "groups_reports_to_person_id_fkey";
                        columns: ["reports_to_person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                ];
            };
            households: {
                Row: {
                    address: string | null;
                    archived_at: string | null;
                    created_at: string;
                    id: string;
                    name: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    address?: string | null;
                    archived_at?: string | null;
                    created_at?: string;
                    id?: string;
                    name: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    address?: string | null;
                    archived_at?: string | null;
                    created_at?: string;
                    id?: string;
                    name?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [];
            };
            meetings: {
                Row: {
                    anonymous_newcomers: number;
                    created_at: string;
                    created_by: string | null;
                    group_id: string | null;
                    head_count: number | null;
                    id: string;
                    kind: string;
                    meeting_date: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    anonymous_newcomers?: number;
                    created_at?: string;
                    created_by?: string | null;
                    group_id?: string | null;
                    head_count?: number | null;
                    id?: string;
                    kind: string;
                    meeting_date: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    anonymous_newcomers?: number;
                    created_at?: string;
                    created_by?: string | null;
                    group_id?: string | null;
                    head_count?: number | null;
                    id?: string;
                    kind?: string;
                    meeting_date?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "meetings_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "meetings_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                ];
            };
            member_change_requests: {
                Row: {
                    base_version: number;
                    changes: NonNullable<Json>;
                    created_at: string;
                    household_id: string | null;
                    id: string;
                    person_id: string | null;
                    reason: string | null;
                    requested_by: string | null;
                    reviewed_at: string | null;
                    reviewed_by: string | null;
                    status: string;
                };
                ComputedFields: never;
                Insert: {
                    base_version: number;
                    changes: NonNullable<Json>;
                    created_at?: string;
                    household_id?: string | null;
                    id?: string;
                    person_id?: string | null;
                    reason?: string | null;
                    requested_by?: string | null;
                    reviewed_at?: string | null;
                    reviewed_by?: string | null;
                    status?: string;
                };
                Update: {
                    base_version?: number;
                    changes?: NonNullable<Json>;
                    created_at?: string;
                    household_id?: string | null;
                    id?: string;
                    person_id?: string | null;
                    reason?: string | null;
                    requested_by?: string | null;
                    reviewed_at?: string | null;
                    reviewed_by?: string | null;
                    status?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "member_change_requests_household_id_fkey";
                        columns: ["household_id"];
                        isOneToOne: false;
                        referencedRelation: "households";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "member_change_requests_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "member_change_requests_requested_by_fkey";
                        columns: ["requested_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "member_change_requests_reviewed_by_fkey";
                        columns: ["reviewed_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            milestone_types: {
                Row: {
                    archived_at: string | null;
                    code: string;
                    created_at: string;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    archived_at?: string | null;
                    code: string;
                    created_at?: string;
                    name_en: string;
                    name_vi: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    archived_at?: string | null;
                    code?: string;
                    created_at?: string;
                    name_en?: string;
                    name_vi?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            milestones: {
                Row: {
                    created_at: string;
                    id: string;
                    note: string | null;
                    occurred_on: string;
                    person_id: string;
                    precision: string;
                    type_code: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: string;
                    note?: string | null;
                    occurred_on: string;
                    person_id: string;
                    precision?: string;
                    type_code: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    id?: string;
                    note?: string | null;
                    occurred_on?: string;
                    person_id?: string;
                    precision?: string;
                    type_code?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "milestones_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "milestones_type_code_fkey";
                        columns: ["type_code"];
                        isOneToOne: false;
                        referencedRelation: "milestone_types";
                        referencedColumns: ["code"];
                    },
                ];
            };
            ministry_plans: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    description: string | null;
                    ends_on: string;
                    group_id: string;
                    id: string;
                    owner_id: string | null;
                    starts_on: string;
                    status: string;
                    title: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    ends_on: string;
                    group_id: string;
                    id?: string;
                    owner_id?: string | null;
                    starts_on: string;
                    status?: string;
                    title: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    ends_on?: string;
                    group_id?: string;
                    id?: string;
                    owner_id?: string | null;
                    starts_on?: string;
                    status?: string;
                    title?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "ministry_plans_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "ministry_plans_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "ministry_plans_owner_id_fkey";
                        columns: ["owner_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            money_accounts: {
                Row: {
                    account_last4: string | null;
                    archived_at: string | null;
                    bank_name: string | null;
                    created_at: string;
                    id: string;
                    kind: string;
                    name: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    account_last4?: string | null;
                    archived_at?: string | null;
                    bank_name?: string | null;
                    created_at?: string;
                    id?: string;
                    kind: string;
                    name: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    account_last4?: string | null;
                    archived_at?: string | null;
                    bank_name?: string | null;
                    created_at?: string;
                    id?: string;
                    kind?: string;
                    name?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            newcomer_visits: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    meeting_id: string;
                    newcomer_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    meeting_id: string;
                    newcomer_id: string;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    meeting_id?: string;
                    newcomer_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "newcomer_visits_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "newcomer_visits_meeting_id_fkey";
                        columns: ["meeting_id"];
                        isOneToOne: false;
                        referencedRelation: "meetings";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "newcomer_visits_newcomer_id_fkey";
                        columns: ["newcomer_id"];
                        isOneToOne: false;
                        referencedRelation: "newcomers";
                        referencedColumns: ["id"];
                    },
                ];
            };
            newcomers: {
                Row: {
                    consent_on: string;
                    created_at: string;
                    created_by: string | null;
                    email: string | null;
                    full_name: string;
                    id: string;
                    note: string | null;
                    phone: string | null;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    consent_on: string;
                    created_at?: string;
                    created_by?: string | null;
                    email?: string | null;
                    full_name: string;
                    id?: string;
                    note?: string | null;
                    phone?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    consent_on?: string;
                    created_at?: string;
                    created_by?: string | null;
                    email?: string | null;
                    full_name?: string;
                    id?: string;
                    note?: string | null;
                    phone?: string | null;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "newcomers_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            offering_count_lines: {
                Row: {
                    amount: number;
                    count_id: string;
                    fund_id: string;
                };
                ComputedFields: never;
                Insert: {
                    amount: number;
                    count_id: string;
                    fund_id: string;
                };
                Update: {
                    amount?: number;
                    count_id?: string;
                    fund_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "offering_count_lines_count_id_fkey";
                        columns: ["count_id"];
                        isOneToOne: false;
                        referencedRelation: "offering_counts";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "offering_count_lines_fund_id_fkey";
                        columns: ["fund_id"];
                        isOneToOne: false;
                        referencedRelation: "funds";
                        referencedColumns: ["id"];
                    },
                ];
            };
            offering_counts: {
                Row: {
                    confirmed_at: string | null;
                    confirmed_by: string | null;
                    created_at: string;
                    created_by: string | null;
                    id: string;
                    mismatch_note: string | null;
                    note: string | null;
                    posted_at: string | null;
                    posted_by: string | null;
                    service_date: string;
                    service_name: string;
                    status: string;
                    updated_at: string;
                    version: number;
                    can_see_offering_count: boolean | null;
                };
                ComputedFields: "can_see_offering_count";
                Insert: {
                    confirmed_at?: string | null;
                    confirmed_by?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    mismatch_note?: string | null;
                    note?: string | null;
                    posted_at?: string | null;
                    posted_by?: string | null;
                    service_date: string;
                    service_name: string;
                    status?: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    confirmed_at?: string | null;
                    confirmed_by?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    mismatch_note?: string | null;
                    note?: string | null;
                    posted_at?: string | null;
                    posted_by?: string | null;
                    service_date?: string;
                    service_name?: string;
                    status?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "offering_counts_confirmed_by_fkey";
                        columns: ["confirmed_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "offering_counts_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "offering_counts_posted_by_fkey";
                        columns: ["posted_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            org_chart_blocks: {
                Row: {
                    code: string;
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    code: string;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    sort_order: number;
                    updated_at?: string;
                };
                Update: {
                    code?: string;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            pastoral_notes: {
                Row: {
                    author_id: string;
                    body: string;
                    created_at: string;
                    id: string;
                    person_id: string;
                    updated_at: string;
                    visited_on: string;
                };
                ComputedFields: never;
                Insert: {
                    author_id?: string;
                    body: string;
                    created_at?: string;
                    id?: string;
                    person_id: string;
                    updated_at?: string;
                    visited_on?: string;
                };
                Update: {
                    author_id?: string;
                    body?: string;
                    created_at?: string;
                    id?: string;
                    person_id?: string;
                    updated_at?: string;
                    visited_on?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "pastoral_notes_author_id_fkey";
                        columns: ["author_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "pastoral_notes_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                ];
            };
            people: {
                Row: {
                    activity: string;
                    address: string | null;
                    birth_date: string | null;
                    consent_on: string | null;
                    created_at: string;
                    email: string | null;
                    faith: string;
                    full_name: string;
                    gender: string | null;
                    household_id: string | null;
                    household_relation: string | null;
                    id: string;
                    note: string | null;
                    other_name: string | null;
                    phone: string | null;
                    profile_id: string | null;
                    search_text: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    activity?: string;
                    address?: string | null;
                    birth_date?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    email?: string | null;
                    faith: string;
                    full_name: string;
                    gender?: string | null;
                    household_id?: string | null;
                    household_relation?: string | null;
                    id?: string;
                    note?: string | null;
                    other_name?: string | null;
                    phone?: string | null;
                    profile_id?: string | null;
                    search_text?: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    activity?: string;
                    address?: string | null;
                    birth_date?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    email?: string | null;
                    faith?: string;
                    full_name?: string;
                    gender?: string | null;
                    household_id?: string | null;
                    household_relation?: string | null;
                    id?: string;
                    note?: string | null;
                    other_name?: string | null;
                    phone?: string | null;
                    profile_id?: string | null;
                    search_text?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "people_household_id_fkey";
                        columns: ["household_id"];
                        isOneToOne: false;
                        referencedRelation: "households";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "people_profile_id_fkey";
                        columns: ["profile_id"];
                        isOneToOne: true;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            permissions: {
                Row: {
                    code: string;
                    created_at: string;
                    description: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    code: string;
                    created_at?: string;
                    description: string;
                    updated_at?: string;
                };
                Update: {
                    code?: string;
                    created_at?: string;
                    description?: string;
                    updated_at?: string;
                };
                Relationships: [];
            };
            plan_activities: {
                Row: {
                    created_at: string;
                    due_on: string | null;
                    id: string;
                    plan_id: string;
                    title: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    due_on?: string | null;
                    id?: string;
                    plan_id: string;
                    title: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    created_at?: string;
                    due_on?: string | null;
                    id?: string;
                    plan_id?: string;
                    title?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_activities_plan_id_fkey";
                        columns: ["plan_id"];
                        isOneToOne: false;
                        referencedRelation: "ministry_plans";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_task_assignees: {
                Row: {
                    created_at: string;
                    profile_id: string;
                    task_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    profile_id: string;
                    task_id: string;
                };
                Update: {
                    created_at?: string;
                    profile_id?: string;
                    task_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_task_assignees_profile_id_fkey";
                        columns: ["profile_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_task_assignees_task_id_fkey";
                        columns: ["task_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_tasks";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_task_notes: {
                Row: {
                    author_id: string;
                    body: string;
                    created_at: string;
                    id: string;
                    task_id: string;
                };
                ComputedFields: never;
                Insert: {
                    author_id?: string;
                    body: string;
                    created_at?: string;
                    id?: string;
                    task_id: string;
                };
                Update: {
                    author_id?: string;
                    body?: string;
                    created_at?: string;
                    id?: string;
                    task_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_task_notes_author_id_fkey";
                        columns: ["author_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_task_notes_task_id_fkey";
                        columns: ["task_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_tasks";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_tasks: {
                Row: {
                    activity_id: string;
                    created_at: string;
                    description: string | null;
                    done_at: string | null;
                    due_on: string | null;
                    id: string;
                    plan_id: string;
                    status: string;
                    title: string;
                    updated_at: string;
                    version: number;
                };
                ComputedFields: never;
                Insert: {
                    activity_id: string;
                    created_at?: string;
                    description?: string | null;
                    done_at?: string | null;
                    due_on?: string | null;
                    id?: string;
                    plan_id: string;
                    status?: string;
                    title: string;
                    updated_at?: string;
                    version?: number;
                };
                Update: {
                    activity_id?: string;
                    created_at?: string;
                    description?: string | null;
                    done_at?: string | null;
                    due_on?: string | null;
                    id?: string;
                    plan_id?: string;
                    status?: string;
                    title?: string;
                    updated_at?: string;
                    version?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_tasks_activity_id_fkey";
                        columns: ["activity_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_activities";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_tasks_plan_id_fkey";
                        columns: ["plan_id"];
                        isOneToOne: false;
                        referencedRelation: "ministry_plans";
                        referencedColumns: ["id"];
                    },
                ];
            };
            position_permissions: {
                Row: {
                    created_at: string;
                    permission_code: string;
                    position_code: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    permission_code: string;
                    position_code: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    permission_code?: string;
                    position_code?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "position_permissions_permission_code_fkey";
                        columns: ["permission_code"];
                        isOneToOne: false;
                        referencedRelation: "permissions";
                        referencedColumns: ["code"];
                    },
                    {
                        foreignKeyName: "position_permissions_position_code_fkey";
                        columns: ["position_code"];
                        isOneToOne: false;
                        referencedRelation: "positions";
                        referencedColumns: ["code"];
                    },
                ];
            };
            positions: {
                Row: {
                    code: string;
                    created_at: string;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    code: string;
                    created_at?: string;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at?: string;
                };
                Update: {
                    code?: string;
                    created_at?: string;
                    name_en?: string;
                    name_vi?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            profiles: {
                Row: {
                    activated_at: string | null;
                    created_at: string;
                    disabled_at: string | null;
                    email: string;
                    full_name: string;
                    id: string;
                    invited_at: string;
                    invited_by: string | null;
                    locale: string;
                    position_code: string;
                    status: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    activated_at?: string | null;
                    created_at?: string;
                    disabled_at?: string | null;
                    email: string;
                    full_name: string;
                    id: string;
                    invited_at?: string;
                    invited_by?: string | null;
                    locale?: string;
                    position_code: string;
                    status?: string;
                    updated_at?: string;
                };
                Update: {
                    activated_at?: string | null;
                    created_at?: string;
                    disabled_at?: string | null;
                    email?: string;
                    full_name?: string;
                    id?: string;
                    invited_at?: string;
                    invited_by?: string | null;
                    locale?: string;
                    position_code?: string;
                    status?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "profiles_invited_by_fkey";
                        columns: ["invited_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "profiles_position_code_fkey";
                        columns: ["position_code"];
                        isOneToOne: false;
                        referencedRelation: "positions";
                        referencedColumns: ["code"];
                    },
                ];
            };
            responsibilities: {
                Row: {
                    code: string;
                    created_at: string;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    code: string;
                    created_at?: string;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at?: string;
                };
                Update: {
                    code?: string;
                    created_at?: string;
                    name_en?: string;
                    name_vi?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            responsibility_permissions: {
                Row: {
                    created_at: string;
                    permission_code: string;
                    responsibility_code: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    permission_code: string;
                    responsibility_code: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    permission_code?: string;
                    responsibility_code?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "responsibility_permissions_permission_code_fkey";
                        columns: ["permission_code"];
                        isOneToOne: false;
                        referencedRelation: "permissions";
                        referencedColumns: ["code"];
                    },
                    {
                        foreignKeyName: "responsibility_permissions_responsibility_code_fkey";
                        columns: ["responsibility_code"];
                        isOneToOne: false;
                        referencedRelation: "responsibilities";
                        referencedColumns: ["code"];
                    },
                ];
            };
            titles: {
                Row: {
                    abbreviation_vi: string | null;
                    code: string;
                    created_at: string;
                    id: string;
                    is_hidden: boolean;
                    name_en: string;
                    name_vi: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    abbreviation_vi?: string | null;
                    code: string;
                    created_at?: string;
                    id?: string;
                    is_hidden?: boolean;
                    name_en: string;
                    name_vi: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    abbreviation_vi?: string | null;
                    code?: string;
                    created_at?: string;
                    id?: string;
                    is_hidden?: boolean;
                    name_en?: string;
                    name_vi?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            user_responsibilities: {
                Row: {
                    created_at: string;
                    responsibility_code: string;
                    updated_at: string;
                    user_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    responsibility_code: string;
                    updated_at?: string;
                    user_id: string;
                };
                Update: {
                    created_at?: string;
                    responsibility_code?: string;
                    updated_at?: string;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "user_responsibilities_responsibility_code_fkey";
                        columns: ["responsibility_code"];
                        isOneToOne: false;
                        referencedRelation: "responsibilities";
                        referencedColumns: ["code"];
                    },
                    {
                        foreignKeyName: "user_responsibilities_user_id_fkey";
                        columns: ["user_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            user_titles: {
                Row: {
                    created_at: string;
                    title_id: string;
                    updated_at: string;
                    user_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    title_id: string;
                    updated_at?: string;
                    user_id: string;
                };
                Update: {
                    created_at?: string;
                    title_id?: string;
                    updated_at?: string;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "user_titles_title_id_fkey";
                        columns: ["title_id"];
                        isOneToOne: false;
                        referencedRelation: "titles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "user_titles_user_id_fkey";
                        columns: ["user_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            visits: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    follow_up: string | null;
                    id: string;
                    method: string;
                    person_id: string;
                    planned_on: string;
                    status: string;
                    updated_at: string;
                    version: number;
                    visited_on: string | null;
                    visitor_id: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    follow_up?: string | null;
                    id?: string;
                    method?: string;
                    person_id: string;
                    planned_on: string;
                    status?: string;
                    updated_at?: string;
                    version?: number;
                    visited_on?: string | null;
                    visitor_id: string;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    follow_up?: string | null;
                    id?: string;
                    method?: string;
                    person_id?: string;
                    planned_on?: string;
                    status?: string;
                    updated_at?: string;
                    version?: number;
                    visited_on?: string | null;
                    visitor_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "visits_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "visits_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "visits_visitor_id_fkey";
                        columns: ["visitor_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
        };
        Views: {
            [_ in never]: never;
        };
        Functions: {
            activate_current_user: {
                Args: Record<PropertyKey, never>;
                Returns: string;
            };
            active_user_manager_count: {
                Args: Record<PropertyKey, never>;
                Returns: number;
            };
            add_newcomer_visit: {
                Args: {
                    p_date: string;
                    p_email?: string;
                    p_full_name?: string;
                    p_newcomer_id: string;
                    p_note?: string;
                    p_phone?: string;
                };
                Returns: string;
            };
            add_task_note: {
                Args: { p_body: string; p_task_id: string };
                Returns: string;
            };
            assignable_profiles: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    full_name: string;
                    id: string;
                }[];
            };
            assignee_not_responsible: {
                Args: { p_plan_id: string; p_profile_id: string };
                Returns: boolean;
            };
            attach_expense_request_file: {
                Args: { p_id: string; p_path: string; p_version: number };
                Returns: undefined;
            };
            attendance_group_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            attendance_open: { Args: { p_date: string }; Returns: boolean };
            attendance_roll: {
                Args: { p_date: string; p_group_id: string; p_kind: string };
                Returns: {
                    editable: boolean;
                    full_name: string;
                    is_member: boolean;
                    person_id: string;
                    present: boolean;
                    role: string;
                    taken: boolean;
                }[];
            };
            attendance_start_date: {
                Args: Record<PropertyKey, never>;
                Returns: string;
            };
            attendance_today: {
                Args: Record<PropertyKey, never>;
                Returns: string;
            };
            attendance_year_summary: {
                Args: { p_kind: string; p_year: number };
                Returns: {
                    absent: number;
                    full_name: string;
                    groups: Json;
                    person_id: string;
                    present: number;
                }[];
            };
            audit_log_actors: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    actor_id: string;
                    actor_name: string;
                }[];
            };
            audit_log_entries: {
                Args: {
                    action_name?: string;
                    actor?: string;
                    before_id?: number;
                    date_from?: string;
                    date_to?: string;
                    page_size?: number;
                    table_filter?: string;
                };
                Returns: {
                    action: string;
                    actor_id: string;
                    actor_name: string;
                    id: number;
                    new_data: Json;
                    occurred_at: string;
                    old_data: Json;
                    record_id: string;
                    table_name: string;
                    user_name: string;
                }[];
            };
            audit_log_tables: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    table_name: string;
                }[];
            };
            can_comment_finance: {
                Args: Record<PropertyKey, never>;
                Returns: boolean;
            };
            can_comment_group: {
                Args: { p_group_id: string };
                Returns: boolean;
            };
            can_edit_plan: { Args: { p_plan_id: string }; Returns: boolean };
            can_manage_event: {
                Args: { p_event_id: string };
                Returns: boolean;
            };
            can_manage_event_as: {
                Args: { p_group_id: string; p_is_public: boolean };
                Returns: boolean;
            };
            can_review_member_change: {
                Args: { p_request_id: string };
                Returns: boolean;
            };
            can_see_offering_count: {
                Args: {
                    p_count: Omit<
                        Database["public"]["Tables"]["offering_counts"]["Row"],
                        Database["public"]["Tables"]["offering_counts"]["ComputedFields"]
                    >;
                };
                Returns: boolean;
            };
            can_view_person: { Args: { person: string }; Returns: boolean };
            can_view_plan: { Args: { p_plan_id: string }; Returns: boolean };
            can_write_roll: {
                Args: { p_group_id: string; p_kind: string };
                Returns: boolean;
            };
            cancel_expense_request: {
                Args: { p_id: string; p_version: number };
                Returns: undefined;
            };
            cancel_registration: { Args: { p_id: string }; Returns: undefined };
            change_group_role: {
                Args: {
                    p_group_id: string;
                    p_on?: string;
                    p_person_id: string;
                    p_role: string;
                };
                Returns: undefined;
            };
            check_group_limits: {
                Args: {
                    p_group_id: string;
                    p_person_id: string;
                    p_role: string;
                };
                Returns: undefined;
            };
            close_period: { Args: { p_month: string }; Returns: undefined };
            confirm_offering_count: {
                Args: { p_id: string; p_version: number };
                Returns: undefined;
            };
            contact_attempt: {
                Args: { p_source_hash: string; p_submission_id: string };
                Returns: string;
            };
            contact_mark_sent: {
                Args: { p_submission_id: string };
                Returns: undefined;
            };
            current_groups_of_kind: {
                Args: {
                    p_except_group_id: string;
                    p_kind: string;
                    p_leads_only: boolean;
                    p_person_id: string;
                };
                Returns: Json;
            };
            erase_newcomer: { Args: { p_id: string }; Returns: undefined };
            erase_person: {
                Args: { p_person_id: string; p_typed_name: string };
                Returns: undefined;
            };
            event_registration_attempt: {
                Args: { p_source_hash: string; p_submission_id: string };
                Returns: string;
            };
            event_seats_taken: {
                Args: { p_event_id: string };
                Returns: number;
            };
            finance_actor_names: {
                Args: { p_ids: string[] };
                Returns: {
                    full_name: string;
                    id: string;
                }[];
            };
            finance_donor_names: {
                Args: { p_ids: string[] };
                Returns: {
                    full_name: string;
                    id: string;
                }[];
            };
            finance_group_options: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    id: string;
                    kind: string;
                    name_en: string;
                    name_vi: string;
                }[];
            };
            finance_internal: {
                Args: Record<PropertyKey, never>;
                Returns: boolean;
            };
            finance_month_closed: { Args: { p_day: string }; Returns: boolean };
            finance_report: {
                Args: { p_from: string; p_to: string };
                Returns: Json;
            };
            finance_signed_amount: {
                Args: { p_amount: number; p_kind: string };
                Returns: number;
            };
            finance_summary: {
                Args: { p_year: number };
                Returns: {
                    closing_balance: number;
                    expense: number;
                    fund_id: string;
                    income: number;
                    month: string;
                    name_en: string;
                    name_vi: string;
                }[];
            };
            group_comment_thread: {
                Args: { p_group_id: string };
                Returns: {
                    author_name: string;
                    body: string;
                    created_at: string;
                    id: string;
                    mine: boolean;
                    updated_at: string;
                }[];
            };
            group_limit_violations: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    full_name: string;
                    groups: Json;
                    person_id: string;
                    rule: string;
                }[];
            };
            group_roster: {
                Args: { p_group_id?: string };
                Returns: {
                    ended_on: string;
                    full_name: string;
                    group_id: string;
                    person_id: string;
                    role: string;
                    started_on: string;
                }[];
            };
            has_permission: { Args: { permission: string }; Returns: boolean };
            holds_user_management: {
                Args: { target_user_id: string };
                Returns: boolean;
            };
            household_change_oversight: {
                Args: { p_household_id: string };
                Returns: boolean;
            };
            household_change_scope: {
                Args: { p_household_id: string };
                Returns: boolean;
            };
            immutable_unaccent: { Args: { value: string }; Returns: string };
            import_people: { Args: { rows: Json }; Returns: number };
            insert_task_note: {
                Args: { p_body: string; p_task_id: string };
                Returns: string;
            };
            is_admin_profile: {
                Args: { p_profile_id: string };
                Returns: boolean;
            };
            is_task_assignee: { Args: { p_task_id: string }; Returns: boolean };
            led_group_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            led_person_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            link_person_account: {
                Args: { p_person_id: string; p_profile_id?: string };
                Returns: undefined;
            };
            managed_group_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            mark_count_mismatch: {
                Args: { p_id: string; p_note: string; p_version: number };
                Returns: undefined;
            };
            mark_registration_attended: {
                Args: { p_attended: boolean; p_id: string };
                Returns: undefined;
            };
            member_change_oversight: {
                Args: { p_person_id: string };
                Returns: boolean;
            };
            member_change_scope: {
                Args: { p_person_id: string };
                Returns: boolean;
            };
            ministry_schedule_conflicts: {
                Args: { p_group_id: string; p_person_id: string };
                Returns: {
                    group_id: string;
                    meeting_end: string;
                    meeting_start: string;
                    meeting_weekday: number;
                    name_en: string;
                    name_vi: string;
                }[];
            };
            move_title: {
                Args: { direction: number; target_title_id: string };
                Returns: undefined;
            };
            my_group_overview: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    group_id: string;
                    kind: string;
                    member_count: number;
                    name_en: string;
                    name_vi: string;
                    relation: string;
                }[];
            };
            my_group_role: { Args: { p_group_id: string }; Returns: string };
            my_member_change_requests: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    changes: Json;
                    created_at: string;
                    household_id: string;
                    household_name: string;
                    id: string;
                    person_id: string;
                    person_name: string;
                    reason: string;
                    reviewed_at: string;
                    status: string;
                }[];
            };
            my_milestones: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    id: string;
                    name_en: string;
                    name_vi: string;
                    note: string;
                    occurred_on: string;
                    precision: string;
                    type_code: string;
                }[];
            };
            my_overdue_count: {
                Args: Record<PropertyKey, never>;
                Returns: number;
            };
            my_permissions: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            my_person: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    address: string;
                    birth_date: string;
                    email: string;
                    full_name: string;
                    gender: string;
                    id: string;
                    other_name: string;
                    phone: string;
                    version: number;
                }[];
            };
            my_person_id: { Args: Record<PropertyKey, never>; Returns: string };
            my_plan_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            my_roll_groups: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    group_id: string;
                    kind: string;
                    name_en: string;
                    name_vi: string;
                    role: string;
                }[];
            };
            my_work: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    due_on: string;
                    group_name_en: string;
                    group_name_vi: string;
                    id: string;
                    kind: string;
                    method: string;
                    overdue: boolean;
                    plan_id: string;
                    plan_title: string;
                    status: string;
                    title: string;
                    version: number;
                }[];
            };
            newcomer_list: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    consent_on: string;
                    email: string;
                    first_visit: string;
                    full_name: string;
                    id: string;
                    last_visit: string;
                    note: string;
                    phone: string;
                    version: number;
                    visits: number;
                }[];
            };
            newcomer_matches: {
                Args: { p_email: string; p_full_name: string; p_phone: string };
                Returns: {
                    email: string;
                    full_name: string;
                    id: string;
                    last_visit: string;
                    matches: string[];
                    phone: string;
                    visits: number;
                }[];
            };
            normalize_phone: { Args: { value: string }; Returns: string };
            open_empty_roll: {
                Args: { p_date: string; p_group_id: string; p_kind: string };
                Returns: number;
            };
            open_roll_for_write: {
                Args: { p_date: string; p_group_id: string; p_kind: string };
                Returns: string;
            };
            open_sunday_for_secretary: {
                Args: { p_date: string };
                Returns: string;
            };
            org_chart: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    board_id: string;
                    board_name_en: string;
                    board_name_vi: string;
                    board_sort_order: number;
                    full_name: string;
                    roles: Json;
                }[];
            };
            org_chart_entries: {
                Args: { current_only: boolean };
                Returns: {
                    board_id: string;
                    ended_on: string;
                    full_name: string;
                    kind: string;
                    name_en: string;
                    name_vi: string;
                    person_id: string;
                    sort_key: number;
                    started_on: string;
                }[];
            };
            org_chart_graph: {
                Args: Record<PropertyKey, never>;
                Returns: Json;
            };
            org_chart_history: {
                Args: { p_board_id: string };
                Returns: {
                    ended_on: string;
                    full_name: string;
                    kind: string;
                    name_en: string;
                    name_vi: string;
                    started_on: string;
                }[];
            };
            pastoral_note_thread: {
                Args: { p_person_id: string };
                Returns: {
                    author_name: string;
                    body: string;
                    created_at: string;
                    id: string;
                    mine: boolean;
                    updated_at: string;
                    visited_on: string;
                }[];
            };
            pay_expense_request: {
                Args: {
                    p_account_id: string;
                    p_amount: number;
                    p_category_id?: string;
                    p_fund_id: string;
                    p_id: string;
                    p_note: string;
                    p_occurred_on: string;
                    p_version: number;
                };
                Returns: string;
            };
            pending_finance_work_count: {
                Args: Record<PropertyKey, never>;
                Returns: number;
            };
            pending_member_change_count: {
                Args: Record<PropertyKey, never>;
                Returns: number;
            };
            pending_member_changes: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    base_version: number;
                    changes: Json;
                    created_at: string;
                    current_values: Json;
                    current_version: number;
                    household_id: string;
                    household_name: string;
                    household_names: Json;
                    id: string;
                    person_id: string;
                    person_name: string;
                    requested_by_name: string;
                }[];
            };
            person_lookup: {
                Args: { max_results?: number; query: string };
                Returns: {
                    full_name: string;
                    household_name: string;
                    id: string;
                }[];
            };
            plan_calendar: {
                Args: { p_from: string; p_to: string };
                Returns: {
                    ends_on: string;
                    group_id: string;
                    group_name_en: string;
                    group_name_vi: string;
                    id: string;
                    owner_name: string;
                    owner_overlap: boolean;
                    starts_on: string;
                    status: string;
                    title: string;
                }[];
            };
            plan_group_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            plan_group_is_open: {
                Args: { p_plan_id: string };
                Returns: boolean;
            };
            plan_group_plan_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            plan_groups: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    archived: boolean;
                    can_edit: boolean;
                    id: string;
                    kind: string;
                    name_en: string;
                    name_vi: string;
                }[];
            };
            plan_overview: {
                Args: { p_group_id?: string };
                Returns: {
                    blocked_tasks: number;
                    can_edit: boolean;
                    done_tasks: number;
                    ends_on: string;
                    group_id: string;
                    group_name_en: string;
                    group_name_vi: string;
                    id: string;
                    overdue_tasks: number;
                    owner_id: string;
                    owner_name: string;
                    starts_on: string;
                    status: string;
                    title: string;
                    total_tasks: number;
                }[];
            };
            plan_progress: {
                Args: { p_plan_id: string };
                Returns: {
                    blocked: number;
                    done: number;
                    full_name: string;
                    not_responsible: boolean;
                    overdue: number;
                    profile_id: string;
                    total: number;
                }[];
            };
            plan_task_list: {
                Args: { p_plan_id: string };
                Returns: {
                    activity_id: string;
                    assignees: Json;
                    description: string;
                    due_on: string;
                    id: string;
                    mine: boolean;
                    note_count: number;
                    overdue: boolean;
                    status: string;
                    title: string;
                    version: number;
                }[];
            };
            possible_duplicates: {
                Args: {
                    email?: string;
                    exclude_id?: string;
                    full_name: string;
                    phone?: string;
                };
                Returns: {
                    full_name: string;
                    household_name: string;
                    id: string;
                    matches: string[];
                }[];
            };
            possible_duplicates_many: {
                Args: { candidates: Json; exclude_id?: string };
                Returns: {
                    candidate: number;
                    full_name: string;
                    household_name: string;
                    id: string;
                    matches: string[];
                }[];
            };
            post_offering_count: {
                Args: { p_account_id: string; p_id: string; p_version: number };
                Returns: undefined;
            };
            promote_registration: {
                Args: { p_id: string };
                Returns: undefined;
            };
            purge_event_registrations: {
                Args: Record<PropertyKey, never>;
                Returns: number;
            };
            record_transfer: {
                Args: {
                    p_amount: number;
                    p_description?: string;
                    p_from_account: string;
                    p_from_fund: string;
                    p_occurred_on: string;
                    p_to_account: string;
                    p_to_fund: string;
                };
                Returns: string;
            };
            register_for_event: {
                Args: {
                    p_answers: Json;
                    p_email: string;
                    p_event_id: string;
                    p_full_name: string;
                    p_guests: number;
                    p_phone: string;
                    p_source: string;
                    p_submission_id: string;
                };
                Returns: {
                    registration_id: string;
                    status: string;
                }[];
            };
            remove_newcomer_visit: {
                Args: { p_date: string; p_newcomer_id: string };
                Returns: undefined;
            };
            reopen_period: {
                Args: { p_month: string; p_reason: string };
                Returns: undefined;
            };
            request_household_change: {
                Args: {
                    p_household_id: string;
                    p_values: Json;
                    p_version?: number;
                };
                Returns: string;
            };
            request_member_change: {
                Args: {
                    p_person_id: string;
                    p_values: Json;
                    p_version?: number;
                };
                Returns: string;
            };
            review_expense_request: {
                Args: {
                    p_approve: boolean;
                    p_id: string;
                    p_reason: string;
                    p_version: number;
                };
                Returns: undefined;
            };
            review_member_change: {
                Args: {
                    p_approve: boolean;
                    p_reason?: string;
                    p_request_id: string;
                };
                Returns: undefined;
            };
            save_offering_count: {
                Args: {
                    p_id: string;
                    p_lines: Json;
                    p_note: string;
                    p_service_date: string;
                    p_service_name: string;
                    p_version?: number;
                };
                Returns: string;
            };
            save_sunday_count: {
                Args: {
                    p_anonymous_newcomers: number;
                    p_date: string;
                    p_head_count: number;
                    p_version: number;
                };
                Returns: {
                    marked_total: number;
                    version: number;
                }[];
            };
            search_people: {
                Args: {
                    activity?: string;
                    baptized_from?: string;
                    baptized_to?: string;
                    faith?: string;
                    gender?: string;
                    group_id?: string;
                    include_inactive?: boolean;
                    joined_from?: string;
                    joined_to?: string;
                    page?: number;
                    page_size?: number;
                    query?: string;
                    unconfirmed?: boolean;
                };
                Returns: {
                    activity: string;
                    birth_date: string;
                    consent_on: string;
                    email: string;
                    faith: string;
                    full_name: string;
                    gender: string;
                    groups: Json;
                    household_id: string;
                    household_name: string;
                    id: string;
                    other_name: string;
                    phone: string;
                    total_count: number;
                }[];
            };
            search_terms: { Args: { query: string }; Returns: string[] };
            set_attendance: {
                Args: {
                    p_date: string;
                    p_group_id: string;
                    p_kind: string;
                    p_person_id: string;
                    p_present: boolean;
                };
                Returns: number;
            };
            set_task_status: {
                Args: {
                    p_note?: string;
                    p_status: string;
                    p_task_id: string;
                    p_version: number;
                };
                Returns: number;
            };
            submit_expense_request: {
                Args: {
                    p_amount_estimate: number;
                    p_group_id?: string;
                    p_purpose: string;
                };
                Returns: string;
            };
            sunday_overview: {
                Args: { p_date: string };
                Returns: {
                    anonymous_newcomers: number;
                    group_id: string;
                    head_count: number;
                    meeting_version: number;
                    name_en: string;
                    name_vi: string;
                    newcomers_recorded: number;
                    present: number;
                    roll_taken: boolean;
                }[];
            };
            sunday_year_totals: {
                Args: { p_year: number };
                Returns: {
                    head_count: number;
                    newcomers: number;
                    services: number;
                }[];
            };
            task_note_thread: {
                Args: { p_task_id: string };
                Returns: {
                    author_name: string;
                    body: string;
                    created_at: string;
                    id: string;
                    mine: boolean;
                }[];
            };
            title_holder_counts: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    holders: number;
                    title_id: string;
                }[];
            };
            unlinked_accounts: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    full_name: string;
                    id: string;
                    status: string;
                }[];
            };
            update_my_person: {
                Args: { p_values: Json; p_version: number };
                Returns: number;
            };
            update_newcomer: {
                Args: {
                    p_email: string;
                    p_full_name: string;
                    p_id: string;
                    p_note: string;
                    p_phone: string;
                    p_version: number;
                };
                Returns: number;
            };
            update_user_access: {
                Args: {
                    new_full_name: string;
                    new_position_code: string;
                    new_responsibility_codes: string[];
                    new_title_ids: string[];
                    target_user_id: string;
                };
                Returns: undefined;
            };
            visible_plan_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            visit_candidates: {
                Args: { p_query?: string };
                Returns: {
                    full_name: string;
                    id: string;
                }[];
            };
            visit_list: {
                Args: {
                    p_group_id?: string;
                    p_method?: string;
                    p_status?: string;
                };
                Returns: {
                    can_plan: boolean;
                    follow_up: string;
                    id: string;
                    method: string;
                    mine: boolean;
                    person_id: string;
                    person_name: string;
                    planned_on: string;
                    status: string;
                    version: number;
                    visited_on: string;
                    visitor_id: string;
                    visitor_name: string;
                }[];
            };
            visit_overview: {
                Args: { p_group_id?: string };
                Returns: {
                    last_visited_on: string;
                    next_planned_on: string;
                    open_visits: number;
                    person_id: string;
                    person_name: string;
                }[];
            };
            visit_person_ids: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
            };
            void_transaction: {
                Args: { p_id: string; p_reason: string; p_version: number };
                Returns: undefined;
            };
        };
        Enums: {
            [_ in never]: never;
        };
        CompositeTypes: {
            [_ in never]: never;
        };
    };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
    keyof Database,
    "public"
>];

export type Tables<
    DefaultSchemaTableNameOrOptions extends
        | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
        ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
              DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
        : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
          DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
          Row: infer R;
      }
        ? R
        : never
    : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
            DefaultSchema["Views"])
      ? (DefaultSchema["Tables"] &
            DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
            Row: infer R;
        }
          ? R
          : never
      : never;

export type TablesInsert<
    DefaultSchemaTableNameOrOptions extends
        | keyof DefaultSchema["Tables"]
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
        ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
        : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
          Insert: infer I;
      }
        ? I
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
      ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
            Insert: infer I;
        }
          ? I
          : never
      : never;

export type TablesUpdate<
    DefaultSchemaTableNameOrOptions extends
        | keyof DefaultSchema["Tables"]
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
        ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
        : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
          Update: infer U;
      }
        ? U
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
      ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
            Update: infer U;
        }
          ? U
          : never
      : never;

export type Enums<
    DefaultSchemaEnumNameOrOptions extends
        | keyof DefaultSchema["Enums"]
        | { schema: keyof DatabaseWithoutInternals },
    EnumName extends (DefaultSchemaEnumNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
        ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
        : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
    : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
      ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
      : never;

export type CompositeTypes<
    PublicCompositeTypeNameOrOptions extends
        | keyof DefaultSchema["CompositeTypes"]
        | { schema: keyof DatabaseWithoutInternals },
    CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
        ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
        : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
    : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
      ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
      : never;

export const Constants = {
    public: {
        Enums: {},
    },
} as const;
