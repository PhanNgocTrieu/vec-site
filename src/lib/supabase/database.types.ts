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
            books: {
                Row: {
                    author: string | null;
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    file_name: string | null;
                    file_path: string | null;
                    id: string;
                    link_url: string | null;
                    publish_at: string | null;
                    title: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    author?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    file_name?: string | null;
                    file_path?: string | null;
                    id?: string;
                    link_url?: string | null;
                    publish_at?: string | null;
                    title: string;
                    updated_at?: string;
                };
                Update: {
                    author?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    file_name?: string | null;
                    file_path?: string | null;
                    id?: string;
                    link_url?: string | null;
                    publish_at?: string | null;
                    title?: string;
                    updated_at?: string;
                };
                Relationships: [];
            };
            church_info: {
                Row: {
                    address: string | null;
                    email: string | null;
                    facebook_url: string | null;
                    id: boolean;
                    map_url: string | null;
                    phone: string | null;
                    service_times_en: string | null;
                    service_times_vi: string | null;
                    updated_at: string;
                    youtube_url: string | null;
                };
                ComputedFields: never;
                Insert: {
                    address?: string | null;
                    email?: string | null;
                    facebook_url?: string | null;
                    id?: boolean;
                    map_url?: string | null;
                    phone?: string | null;
                    service_times_en?: string | null;
                    service_times_vi?: string | null;
                    updated_at?: string;
                    youtube_url?: string | null;
                };
                Update: {
                    address?: string | null;
                    email?: string | null;
                    facebook_url?: string | null;
                    id?: boolean;
                    map_url?: string | null;
                    phone?: string | null;
                    service_times_en?: string | null;
                    service_times_vi?: string | null;
                    updated_at?: string;
                    youtube_url?: string | null;
                };
                Relationships: [];
            };
            church_roles: {
                Row: {
                    chart_level: string | null;
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    chart_level?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    chart_level?: string | null;
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            document_types: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    part: string;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    part: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    part?: string;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "document_types_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            documents: {
                Row: {
                    created_at: string;
                    created_by: string | null;
                    description: string | null;
                    document_date: string | null;
                    file_name: string;
                    file_path: string;
                    file_size: number;
                    group_id: string | null;
                    id: string;
                    part: string;
                    title: string;
                    type_id: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    document_date?: string | null;
                    file_name: string;
                    file_path: string;
                    file_size: number;
                    group_id?: string | null;
                    id?: string;
                    part: string;
                    title: string;
                    type_id: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    document_date?: string | null;
                    file_name?: string;
                    file_path?: string;
                    file_size?: number;
                    group_id?: string | null;
                    id?: string;
                    part?: string;
                    title?: string;
                    type_id?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "documents_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "documents_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "documents_type_part";
                        columns: ["type_id", "part"];
                        isOneToOne: false;
                        referencedRelation: "document_types";
                        referencedColumns: ["id", "part"];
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
                    overseer_id: string | null;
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
                    overseer_id?: string | null;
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
                    overseer_id?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "groups_overseer_id_fkey";
                        columns: ["overseer_id"];
                        isOneToOne: false;
                        referencedRelation: "leader_assignments";
                        referencedColumns: ["id"];
                    },
                ];
            };
            leader_assignments: {
                Row: {
                    chart_order: number;
                    created_at: string;
                    group_id: string | null;
                    id: string;
                    is_leader: boolean;
                    person_id: string | null;
                    person_other: string | null;
                    role_id: string;
                    started_on: string | null;
                    title: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    chart_order?: number;
                    created_at?: string;
                    group_id?: string | null;
                    id?: string;
                    is_leader?: boolean;
                    person_id?: string | null;
                    person_other?: string | null;
                    role_id: string;
                    started_on?: string | null;
                    title?: string | null;
                    updated_at?: string;
                };
                Update: {
                    chart_order?: number;
                    created_at?: string;
                    group_id?: string | null;
                    id?: string;
                    is_leader?: boolean;
                    person_id?: string | null;
                    person_other?: string | null;
                    role_id?: string;
                    started_on?: string | null;
                    title?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "leader_assignments_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "leader_assignments_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "leader_assignments_role_id_fkey";
                        columns: ["role_id"];
                        isOneToOne: false;
                        referencedRelation: "church_roles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            ministries: {
                Row: {
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    group_id: string | null;
                    id: string;
                    image_path: string | null;
                    name_en: string | null;
                    name_vi: string | null;
                    publish_at: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    group_id?: string | null;
                    id?: string;
                    image_path?: string | null;
                    name_en?: string | null;
                    name_vi?: string | null;
                    publish_at?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    group_id?: string | null;
                    id?: string;
                    image_path?: string | null;
                    name_en?: string | null;
                    name_vi?: string | null;
                    publish_at?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "ministries_group_id_fkey";
                        columns: ["group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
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
            page_blocks: {
                Row: {
                    body_en: string | null;
                    body_vi: string | null;
                    created_at: string;
                    enabled: boolean;
                    id: string;
                    page: string;
                    sort_order: number;
                    title_en: string | null;
                    title_vi: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    body_en?: string | null;
                    body_vi?: string | null;
                    created_at?: string;
                    enabled?: boolean;
                    id?: string;
                    page: string;
                    sort_order?: number;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Update: {
                    body_en?: string | null;
                    body_vi?: string | null;
                    created_at?: string;
                    enabled?: boolean;
                    id?: string;
                    page?: string;
                    sort_order?: number;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Relationships: [];
            };
            people: {
                Row: {
                    activity: string;
                    address: string | null;
                    baptism: string | null;
                    birth_date: string | null;
                    commune: string | null;
                    consent_on: string | null;
                    created_at: string;
                    district: string | null;
                    email: string | null;
                    ethnicity: string | null;
                    faith: string;
                    faithful: boolean | null;
                    former_church: string | null;
                    from_account: boolean;
                    full_name: string;
                    gender: string | null;
                    id: string;
                    joined_on: string | null;
                    major: string | null;
                    marital_status: string | null;
                    married_on: string | null;
                    note: string | null;
                    occupation: string | null;
                    other_name: string | null;
                    phone: string | null;
                    profile_id: string | null;
                    province: string | null;
                    school: string | null;
                    search_text: string;
                    updated_at: string;
                    version: number;
                    village: string | null;
                };
                ComputedFields: never;
                Insert: {
                    activity?: string;
                    address?: string | null;
                    baptism?: string | null;
                    birth_date?: string | null;
                    commune?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    district?: string | null;
                    email?: string | null;
                    ethnicity?: string | null;
                    faith: string;
                    faithful?: boolean | null;
                    former_church?: string | null;
                    from_account?: boolean;
                    full_name: string;
                    gender?: string | null;
                    id?: string;
                    joined_on?: string | null;
                    major?: string | null;
                    marital_status?: string | null;
                    married_on?: string | null;
                    note?: string | null;
                    occupation?: string | null;
                    other_name?: string | null;
                    phone?: string | null;
                    profile_id?: string | null;
                    province?: string | null;
                    school?: string | null;
                    search_text?: string;
                    updated_at?: string;
                    version?: number;
                    village?: string | null;
                };
                Update: {
                    activity?: string;
                    address?: string | null;
                    baptism?: string | null;
                    birth_date?: string | null;
                    commune?: string | null;
                    consent_on?: string | null;
                    created_at?: string;
                    district?: string | null;
                    email?: string | null;
                    ethnicity?: string | null;
                    faith?: string;
                    faithful?: boolean | null;
                    former_church?: string | null;
                    from_account?: boolean;
                    full_name?: string;
                    gender?: string | null;
                    id?: string;
                    joined_on?: string | null;
                    major?: string | null;
                    marital_status?: string | null;
                    married_on?: string | null;
                    note?: string | null;
                    occupation?: string | null;
                    other_name?: string | null;
                    phone?: string | null;
                    profile_id?: string | null;
                    province?: string | null;
                    school?: string | null;
                    search_text?: string;
                    updated_at?: string;
                    version?: number;
                    village?: string | null;
                };
                Relationships: [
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
            person_milestones: {
                Row: {
                    content: string;
                    created_at: string;
                    happened_on: string | null;
                    id: string;
                    person_id: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    content: string;
                    created_at?: string;
                    happened_on?: string | null;
                    id?: string;
                    person_id: string;
                    updated_at?: string;
                };
                Update: {
                    content?: string;
                    created_at?: string;
                    happened_on?: string | null;
                    id?: string;
                    person_id?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "person_milestones_person_id_fkey";
                        columns: ["person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_categories: {
                Row: {
                    created_at: string;
                    id: string;
                    name_en: string | null;
                    name_vi: string | null;
                    sort_order: number;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    id?: string;
                    name_en?: string | null;
                    name_vi?: string | null;
                    sort_order?: number;
                    updated_at?: string;
                };
                Relationships: [];
            };
            plan_frames: {
                Row: {
                    created_at: string;
                    id: string;
                    plan_id: string;
                    sort_order: number;
                    title: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: string;
                    plan_id: string;
                    sort_order?: number;
                    title: string;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    id?: string;
                    plan_id?: string;
                    sort_order?: number;
                    title?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_frames_plan_id_fkey";
                        columns: ["plan_id"];
                        isOneToOne: false;
                        referencedRelation: "plans";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_program_items: {
                Row: {
                    created_at: string;
                    details: string | null;
                    end_time: string | null;
                    frame_id: string | null;
                    id: string;
                    note: string | null;
                    pic_group_id: string | null;
                    pic_id: string | null;
                    pic_other: string | null;
                    pic_person_id: string | null;
                    plan_id: string;
                    same_slot: boolean;
                    slot_date: string | null;
                    sort_order: number;
                    start_time: string | null;
                    title: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    details?: string | null;
                    end_time?: string | null;
                    frame_id?: string | null;
                    id?: string;
                    note?: string | null;
                    pic_group_id?: string | null;
                    pic_id?: string | null;
                    pic_other?: string | null;
                    pic_person_id?: string | null;
                    plan_id: string;
                    same_slot?: boolean;
                    slot_date?: string | null;
                    sort_order?: number;
                    start_time?: string | null;
                    title?: string | null;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    details?: string | null;
                    end_time?: string | null;
                    frame_id?: string | null;
                    id?: string;
                    note?: string | null;
                    pic_group_id?: string | null;
                    pic_id?: string | null;
                    pic_other?: string | null;
                    pic_person_id?: string | null;
                    plan_id?: string;
                    same_slot?: boolean;
                    slot_date?: string | null;
                    sort_order?: number;
                    start_time?: string | null;
                    title?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_program_items_frame";
                        columns: ["frame_id", "plan_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_frames";
                        referencedColumns: ["id", "plan_id"];
                    },
                    {
                        foreignKeyName: "plan_program_items_pic_group_id_fkey";
                        columns: ["pic_group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_program_items_pic_id_fkey";
                        columns: ["pic_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_program_items_pic_person_id_fkey";
                        columns: ["pic_person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_program_items_plan_id_fkey";
                        columns: ["plan_id"];
                        isOneToOne: false;
                        referencedRelation: "plans";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_subtasks: {
                Row: {
                    assignee_id: string | null;
                    created_at: string;
                    done: boolean;
                    id: string;
                    sort_order: number;
                    status: string;
                    task_id: string;
                    title: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    assignee_id?: string | null;
                    created_at?: string;
                    done?: boolean;
                    id?: string;
                    sort_order?: number;
                    status?: string;
                    task_id: string;
                    title?: string | null;
                    updated_at?: string;
                };
                Update: {
                    assignee_id?: string | null;
                    created_at?: string;
                    done?: boolean;
                    id?: string;
                    sort_order?: number;
                    status?: string;
                    task_id?: string;
                    title?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_subtasks_assignee_id_fkey";
                        columns: ["assignee_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_subtasks_task_id_fkey";
                        columns: ["task_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_tasks";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plan_tasks: {
                Row: {
                    created_at: string;
                    deadline: string | null;
                    description: string | null;
                    id: string;
                    notes: string | null;
                    pic_group_id: string | null;
                    pic_id: string | null;
                    pic_other: string | null;
                    pic_person_id: string | null;
                    plan_id: string;
                    sort_order: number;
                    status: string;
                    title: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    deadline?: string | null;
                    description?: string | null;
                    id?: string;
                    notes?: string | null;
                    pic_group_id?: string | null;
                    pic_id?: string | null;
                    pic_other?: string | null;
                    pic_person_id?: string | null;
                    plan_id: string;
                    sort_order?: number;
                    status?: string;
                    title?: string | null;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    deadline?: string | null;
                    description?: string | null;
                    id?: string;
                    notes?: string | null;
                    pic_group_id?: string | null;
                    pic_id?: string | null;
                    pic_other?: string | null;
                    pic_person_id?: string | null;
                    plan_id?: string;
                    sort_order?: number;
                    status?: string;
                    title?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plan_tasks_pic_group_id_fkey";
                        columns: ["pic_group_id"];
                        isOneToOne: false;
                        referencedRelation: "groups";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_tasks_pic_id_fkey";
                        columns: ["pic_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_tasks_pic_person_id_fkey";
                        columns: ["pic_person_id"];
                        isOneToOne: false;
                        referencedRelation: "people";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plan_tasks_plan_id_fkey";
                        columns: ["plan_id"];
                        isOneToOne: false;
                        referencedRelation: "plans";
                        referencedColumns: ["id"];
                    },
                ];
            };
            plans: {
                Row: {
                    address: string | null;
                    category_id: string | null;
                    created_at: string;
                    created_by: string | null;
                    description: string | null;
                    ends_at: string;
                    goal: string | null;
                    id: string;
                    object: string | null;
                    pic_id: string | null;
                    situation: string | null;
                    starts_at: string;
                    title: string;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    address?: string | null;
                    category_id?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    ends_at: string;
                    goal?: string | null;
                    id?: string;
                    object?: string | null;
                    pic_id?: string | null;
                    situation?: string | null;
                    starts_at: string;
                    title: string;
                    updated_at?: string;
                };
                Update: {
                    address?: string | null;
                    category_id?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    description?: string | null;
                    ends_at?: string;
                    goal?: string | null;
                    id?: string;
                    object?: string | null;
                    pic_id?: string | null;
                    situation?: string | null;
                    starts_at?: string;
                    title?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "plans_category_id_fkey";
                        columns: ["category_id"];
                        isOneToOne: false;
                        referencedRelation: "plan_categories";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plans_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "plans_pic_id_fkey";
                        columns: ["pic_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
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
            posts: {
                Row: {
                    body_en: string | null;
                    body_vi: string | null;
                    cover_path: string | null;
                    created_at: string;
                    created_by: string | null;
                    id: string;
                    kind: string;
                    publish_at: string | null;
                    title_en: string | null;
                    title_vi: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    body_en?: string | null;
                    body_vi?: string | null;
                    cover_path?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    kind: string;
                    publish_at?: string | null;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Update: {
                    body_en?: string | null;
                    body_vi?: string | null;
                    cover_path?: string | null;
                    created_at?: string;
                    created_by?: string | null;
                    id?: string;
                    kind?: string;
                    publish_at?: string | null;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "posts_created_by_fkey";
                        columns: ["created_by"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                ];
            };
            profiles: {
                Row: {
                    activated_at: string | null;
                    avatar_path: string | null;
                    created_at: string;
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
                    avatar_path?: string | null;
                    created_at?: string;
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
                    avatar_path?: string | null;
                    created_at?: string;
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
            public_events: {
                Row: {
                    created_at: string;
                    description_en: string | null;
                    description_vi: string | null;
                    ends_at: string;
                    featured: boolean;
                    id: string;
                    location: string | null;
                    publish_at: string | null;
                    starts_at: string;
                    title_en: string | null;
                    title_vi: string | null;
                    updated_at: string;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    ends_at: string;
                    featured?: boolean;
                    id?: string;
                    location?: string | null;
                    publish_at?: string | null;
                    starts_at: string;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Update: {
                    created_at?: string;
                    description_en?: string | null;
                    description_vi?: string | null;
                    ends_at?: string;
                    featured?: boolean;
                    id?: string;
                    location?: string | null;
                    publish_at?: string | null;
                    starts_at?: string;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                };
                Relationships: [];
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
            sermon_schedule: {
                Row: {
                    created_at: string;
                    id: string;
                    interpreter: string | null;
                    logistics: string | null;
                    preacher: string | null;
                    scripture: string | null;
                    sunday: string;
                    title: string | null;
                    updated_at: string;
                    welcoming: string | null;
                    worship_leader: string | null;
                };
                ComputedFields: never;
                Insert: {
                    created_at?: string;
                    id?: string;
                    interpreter?: string | null;
                    logistics?: string | null;
                    preacher?: string | null;
                    scripture?: string | null;
                    sunday: string;
                    title?: string | null;
                    updated_at?: string;
                    welcoming?: string | null;
                    worship_leader?: string | null;
                };
                Update: {
                    created_at?: string;
                    id?: string;
                    interpreter?: string | null;
                    logistics?: string | null;
                    preacher?: string | null;
                    scripture?: string | null;
                    sunday?: string;
                    title?: string | null;
                    updated_at?: string;
                    welcoming?: string | null;
                    worship_leader?: string | null;
                };
                Relationships: [];
            };
            sermons: {
                Row: {
                    audio_url: string | null;
                    created_at: string;
                    id: string;
                    preached_on: string | null;
                    preacher: string | null;
                    publish_at: string | null;
                    summary_en: string | null;
                    summary_vi: string | null;
                    title_en: string | null;
                    title_vi: string | null;
                    updated_at: string;
                    video_url: string | null;
                };
                ComputedFields: never;
                Insert: {
                    audio_url?: string | null;
                    created_at?: string;
                    id?: string;
                    preached_on?: string | null;
                    preacher?: string | null;
                    publish_at?: string | null;
                    summary_en?: string | null;
                    summary_vi?: string | null;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                    video_url?: string | null;
                };
                Update: {
                    audio_url?: string | null;
                    created_at?: string;
                    id?: string;
                    preached_on?: string | null;
                    preacher?: string | null;
                    publish_at?: string | null;
                    summary_en?: string | null;
                    summary_vi?: string | null;
                    title_en?: string | null;
                    title_vi?: string | null;
                    updated_at?: string;
                    video_url?: string | null;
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
            add_program_frame: {
                Args: { p_plan: string; p_title: string };
                Returns: string;
            };
            add_program_item_in_slot: {
                Args: { p_item: string };
                Returns: boolean;
            };
            attach_expense_request_file: {
                Args: { p_id: string; p_path: string; p_version: number };
                Returns: undefined;
            };
            cancel_expense_request: {
                Args: { p_id: string; p_version: number };
                Returns: undefined;
            };
            change_group_role: {
                Args: {
                    p_group_id: string;
                    p_on?: string;
                    p_person_id: string;
                    p_role: string;
                };
                Returns: undefined;
            };
            create_account_person: {
                Args: { p_profile_id: string };
                Returns: undefined;
            };
            delete_program_item: { Args: { p_item: string }; Returns: boolean };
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
            immutable_unaccent: { Args: { value: string }; Returns: string };
            is_admin_account: { Args: { p_user_id: string }; Returns: boolean };
            is_task_pic: { Args: { p_task: string }; Returns: boolean };
            link_person_account: {
                Args: { p_person_id: string; p_profile_id?: string };
                Returns: undefined;
            };
            move_program_item: {
                Args: { p_item: string; p_slot?: boolean; p_up: boolean };
                Returns: boolean;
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
            name_initial: { Args: { p_full_name: string }; Returns: string };
            normalize_phone: { Args: { value: string }; Returns: string };
            org_chart_admins: {
                Args: Record<PropertyKey, never>;
                Returns: string[];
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
            person_for_account: {
                Args: { p_email: string; p_full_name: string };
                Returns: string;
            };
            person_lookup: {
                Args: { max_results?: number; query: string };
                Returns: {
                    full_name: string;
                    id: string;
                }[];
            };
            plan_pic_choices: {
                Args: Record<PropertyKey, never>;
                Returns: {
                    full_name: string;
                    id: string;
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
                    id: string;
                    matches: string[];
                }[];
            };
            possible_duplicates_many: {
                Args: { candidates: Json; exclude_id?: string };
                Returns: {
                    candidate: number;
                    full_name: string;
                    id: string;
                    matches: string[];
                }[];
            };
            program_item_slots: {
                Args: { p_item: string };
                Returns: {
                    id: string;
                    pos: number;
                    slot: number;
                }[];
            };
            remove_user: { Args: { p_user_id: string }; Returns: undefined };
            removing_user: {
                Args: Record<PropertyKey, never>;
                Returns: boolean;
            };
            replace_account_person: {
                Args: { p_created_id: string; p_person_id: string };
                Returns: undefined;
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
            search_people: {
                Args: {
                    activity?: string;
                    faith?: string;
                    gender?: string;
                    group_id?: string;
                    include_inactive?: boolean;
                    initial?: string;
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
                    faithful: boolean;
                    full_name: string;
                    gender: string;
                    groups: Json;
                    id: string;
                    initials: string[];
                    other_name: string;
                    phone: string;
                    total_count: number;
                }[];
            };
            search_terms: { Args: { query: string }; Returns: string[] };
            submit_expense_request: {
                Args: {
                    p_amount_estimate: number;
                    p_group_id?: string;
                    p_purpose: string;
                };
                Returns: string;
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
            update_my_task: {
                Args: { p_notes: string; p_status: string; p_task: string };
                Returns: boolean;
            };
            update_user_access: {
                Args: {
                    new_full_name: string;
                    new_position_code: string;
                    new_responsibility_codes: string[];
                    target_user_id: string;
                };
                Returns: undefined;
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
