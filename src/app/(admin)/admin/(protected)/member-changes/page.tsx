import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    CHANGE_FIELDS,
    orderedChanges,
    type ChangeField,
} from "@/lib/validation/member-change";
import { ReviewButtons } from "./ReviewButtons";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MemberChanges");
    return { title: t("title") };
}

/**
 * Member change requests waiting for approval (004 US11, plan D20; Head Unit, Core Team
 * Leader, System admin). Each shows what changes from what to what; when the record was
 * changed after the request, a warning and the current values. One approval is enough.
 */
export default async function MemberChangesPage({
    searchParams,
}: PageProps<"/admin/member-changes">) {
    const user = await requirePermission("member_changes.review");
    const { done } = await searchParams;
    const t = await getTranslations("MemberChanges");
    const tm = await getTranslations("Members");
    const format = await getFormatter();

    const supabase = await createClient();
    const { data: requests, error } = await supabase.rpc(
        "pending_member_changes",
    );
    if (error) throw error;
    const linkProfiles = can(user, "members.view");

    const show = (field: ChangeField, value: string | null | undefined) => {
        if (value === null || value === undefined || value === "")
            return (
                <span className="text-muted-foreground">{t("emptyValue")}</span>
            );
        if (field === "gender")
            return tm(`gender.${value as "male" | "female"}`);
        if (field === "birthDate")
            return format.dateTime(new Date(`${value}T12:00:00Z`), {
                dateStyle: "medium",
                timeZone: "UTC",
            });
        return value;
    };

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                    {t("intro")}
                </p>
            </div>
            {(done === "approved" || done === "rejected") && (
                <p role="status" className="bg-muted rounded-lg p-3 text-sm">
                    {t(`done.${done}`)}
                </p>
            )}
            {requests.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {t("empty")}
                </p>
            ) : (
                <ul className="flex flex-col gap-4">
                    {requests.map((r) => {
                        const stale = r.base_version !== r.current_version;
                        const current = (r.current_values ?? {}) as Record<
                            string,
                            string | null
                        >;
                        const headingId = `request-${r.id}`;
                        return (
                            <li
                                key={r.id}
                                data-request={r.id}
                                aria-labelledby={headingId}
                                className="flex flex-col gap-3 rounded-lg border p-4"
                            >
                                <div className="flex flex-col gap-0.5">
                                    <h2
                                        id={headingId}
                                        className="text-base font-semibold"
                                    >
                                        {linkProfiles ? (
                                            <Link
                                                href={`/admin/people/${r.person_id}`}
                                                className="underline-offset-4 hover:underline"
                                            >
                                                {r.person_name}
                                            </Link>
                                        ) : (
                                            r.person_name
                                        )}
                                    </h2>
                                    <p className="text-muted-foreground text-sm">
                                        {t("sentBy", {
                                            name:
                                                r.requested_by_name ??
                                                t("formerUser"),
                                            date: format.dateTime(
                                                new Date(r.created_at),
                                                {
                                                    dateStyle: "medium",
                                                    timeStyle: "short",
                                                },
                                            ),
                                        })}
                                    </p>
                                </div>
                                {stale && (
                                    <p
                                        data-stale
                                        className="bg-muted border-l-brand-gold rounded-lg border-l-4 p-3 text-sm"
                                    >
                                        {t("stale")}
                                    </p>
                                )}
                                <table className="w-full text-left text-sm break-words">
                                    <thead className="text-muted-foreground">
                                        <tr>
                                            <th
                                                scope="col"
                                                className="py-1 pr-2 font-medium"
                                            >
                                                {t("field")}
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-1 pr-2 font-medium"
                                            >
                                                {t("old")}
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-1 pr-2 font-medium"
                                            >
                                                {t("new")}
                                            </th>
                                            {stale && (
                                                <th
                                                    scope="col"
                                                    className="py-1 font-medium"
                                                >
                                                    {t("current")}
                                                </th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orderedChanges(r.changes).map(
                                            ({ field, change }) => (
                                                <tr
                                                    key={field}
                                                    data-field={field}
                                                    className="border-t align-top"
                                                >
                                                    <th
                                                        scope="row"
                                                        className="py-2 pr-2 font-medium"
                                                    >
                                                        {tm(`fields.${field}`)}
                                                    </th>
                                                    <td className="py-2 pr-2">
                                                        {show(
                                                            field,
                                                            change.old,
                                                        )}
                                                    </td>
                                                    <td className="py-2 pr-2 font-medium">
                                                        {show(
                                                            field,
                                                            change.new,
                                                        )}
                                                    </td>
                                                    {stale && (
                                                        <td className="py-2">
                                                            {show(
                                                                field,
                                                                current[
                                                                    CHANGE_FIELDS[
                                                                        field
                                                                    ]
                                                                ],
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                                <ReviewButtons
                                    requestId={r.id}
                                    personName={r.person_name}
                                />
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
