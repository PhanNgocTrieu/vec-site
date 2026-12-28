import "server-only";
import { can } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const REQUEST_COLUMNS =
    "id, requested_by, group_id, purpose, amount_estimate, attachment_path, status, reviewed_by, reviewed_at, reject_reason, paid_amount, paid_on, paid_by, paid_at, version, created_at";

export type RequestRow = {
    id: string;
    requested_by: string | null;
    group_id: string | null;
    purpose: string;
    amount_estimate: number;
    attachment_path: string | null;
    status: string;
    reviewed_by: string | null;
    reviewed_at: string | null;
    reject_reason: string | null;
    paid_amount: number | null;
    paid_on: string | null;
    paid_by: string | null;
    paid_at: string | null;
    version: number;
    created_at: string;
};

/** Group names for requests (finance_group_options(): every user who may ask). */
export async function groupNames(user: CurrentUser, locale: string) {
    if (!can(user, "expense_requests.create")) {
        return { options: [], byId: new Map<string, string>() };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("finance_group_options");
    if (error) throw error;
    const options = (data ?? []).map((g) => ({
        id: g.id,
        kind: g.kind,
        name:
            (locale === "vi"
                ? g.name_vi || g.name_en
                : g.name_en || g.name_vi) ?? "",
    }));
    return { options, byId: new Map(options.map((g) => [g.id, g.name])) };
}

/** Names of the people who asked, reviewed and paid (finance_actor_names()). */
export async function requestPeople(rows: RequestRow[]) {
    const ids = [
        ...new Set(
            rows.flatMap((r) =>
                [r.requested_by, r.reviewed_by, r.paid_by].filter(
                    (v): v is string => !!v,
                ),
            ),
        ),
    ];
    if (ids.length === 0) return new Map<string, string>();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("finance_actor_names", {
        p_ids: ids,
    });
    if (error) throw error;
    return new Map((data ?? []).map((r) => [r.id, r.full_name]));
}
