import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/PageHeader";
import { DoneToast } from "@/components/admin/DoneToast";
import { ClipboardCheck } from "lucide-react";
import { Suspense } from "react";
import { EmptyState } from "@/components/admin/EmptyState";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { Relation } from "@/lib/validation/household";
import {
    CHANGE_LABELS,
    orderedChanges,
    type ChangeKey,
    type StoredChange,
} from "@/lib/validation/member-change";
import { ReviewButtons } from "./ReviewButtons";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MemberChanges");
    return { title: t("title") };
}

/**
 * Change requests waiting for approval (004 US11, plan D20, D31): only those the user may
 * review (Core Team: people in the groups they oversee; Head Unit, Core Team Leader:
 * everyone; never their own). Each shows what changes from what to what; when the record
 * or household changed after the request, a warning and the current values. One approval
 * is enough. Below: the requests the user sent, with their status.
 */
export default async function MemberChangesPage() {
    const user = await requirePermission("member_changes.review");
    const t = await getTranslations("MemberChanges");
    const tm = await getTranslations("Members");
    const format = await getFormatter();

    const supabase = await createClient();
    const [pendingResult, sentResult] = await Promise.all([
        supabase.rpc("pending_member_changes"),
        supabase.rpc("my_member_change_requests"),
    ]);
    if (pendingResult.error) throw pendingResult.error;
    if (sentResult.error) throw sentResult.error;
    const requests = pendingResult.data;
    const sent = sentResult.data;
    const linkProfiles = can(user, "members.view");

    const show = (
        key: ChangeKey,
        value: StoredChange["new"] | undefined,
        householdNames: Record<string, string>,
    ) => {
        if (value === null || value === undefined || value === "")
            return (
                <span className="text-muted-foreground">{t("emptyValue")}</span>
            );
        if (typeof value === "object")
            return value.address
                ? t("newHouseholdValue", {
                      name: value.name,
                      address: value.address,
                  })
                : value.name;
        switch (key) {
            case "gender":
                return tm(`gender.${value as "male" | "female"}`);
            case "faith":
                return tm(`faith.${value as "believer" | "non_believer"}`);
            case "activity":
                return tm(
                    `activity.${value as "active" | "moved_away" | "deceased"}`,
                );
            case "household_relation":
                return tm(`relation.${value as Relation}`);
            case "household_id":
                return householdNames[value] ?? t("unknownHousehold");
            case "birth_date":
            case "consent_on":
                return format.dateTime(new Date(`${value}T12:00:00Z`), {
                    dateStyle: "medium",
                    timeZone: "UTC",
                });
            default:
                return value;
        }
    };

    return (
        <section className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <Suspense>
                <DoneToast
                    messages={{
                        approved: t("done.approved"),
                        rejected: t("done.rejected"),
                    }}
                />
            </Suspense>
            {requests.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState icon={ClipboardCheck} title={t("empty")} />
                </div>
            ) : (
                <ul className="flex flex-col gap-4">
                    {requests.map((r) => {
                        const stale = r.base_version !== r.current_version;
                        const current = (r.current_values ?? {}) as Record<
                            string,
                            string | null
                        >;
                        const householdNames = (r.household_names ??
                            {}) as Record<string, string>;
                        const isHousehold = r.household_id !== null;
                        const subject =
                            (isHousehold ? r.household_name : r.person_name) ??
                            "";
                        const headingId = `request-${r.id}`;
                        return (
                            <li
                                key={r.id}
                                data-request={r.id}
                                aria-labelledby={headingId}
                                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:p-6"
                            >
                                <div className="flex flex-col gap-0.5">
                                    <h2
                                        id={headingId}
                                        className="text-base font-semibold"
                                    >
                                        {isHousehold &&
                                            `${t("householdPrefix")} `}
                                        {linkProfiles ? (
                                            <Link
                                                href={
                                                    isHousehold
                                                        ? `/admin/households/${r.household_id}`
                                                        : `/admin/people/${r.person_id}`
                                                }
                                                className="underline-offset-4 hover:underline"
                                            >
                                                {subject}
                                            </Link>
                                        ) : (
                                            subject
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
                                        className="bg-muted border-l-gold rounded-lg border-l-4 p-3 text-sm"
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
                                            ({ key, change }) => (
                                                <tr
                                                    key={key}
                                                    data-field={
                                                        CHANGE_LABELS[key]
                                                    }
                                                    className="border-t align-top"
                                                >
                                                    <th
                                                        scope="row"
                                                        className="py-2 pr-2 font-medium"
                                                    >
                                                        {tm(
                                                            `fields.${CHANGE_LABELS[key]}`,
                                                        )}
                                                    </th>
                                                    <td className="py-2 pr-2">
                                                        {show(
                                                            key,
                                                            change.old,
                                                            householdNames,
                                                        )}
                                                    </td>
                                                    <td className="py-2 pr-2 font-medium">
                                                        {show(
                                                            key,
                                                            change.new,
                                                            householdNames,
                                                        )}
                                                    </td>
                                                    {stale && (
                                                        <td className="py-2">
                                                            {show(
                                                                key,
                                                                current[key],
                                                                householdNames,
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
                                    personName={subject}
                                />
                            </li>
                        );
                    })}
                </ul>
            )}

            {sent.length > 0 && (
                <section
                    aria-labelledby="sent-requests"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="sent-requests"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("sentTitle")}
                    </h2>
                    <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                        {sent.map((r) => (
                            <li
                                key={r.id}
                                data-sent-request={r.id}
                                className="flex flex-col gap-0.5 p-3 text-sm"
                            >
                                <p className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-medium">
                                        {r.person_name ?? r.household_name}
                                    </span>
                                    <span aria-hidden>·</span>
                                    <span
                                        data-status={r.status}
                                        className={
                                            r.status === "rejected"
                                                ? "text-destructive font-medium"
                                                : r.status === "approved"
                                                  ? "font-medium"
                                                  : "text-muted-foreground"
                                        }
                                    >
                                        {t(
                                            `status.${r.status as "pending" | "approved" | "rejected"}`,
                                        )}
                                    </span>
                                </p>
                                <p className="text-muted-foreground">
                                    {t("sentOn", {
                                        date: format.dateTime(
                                            new Date(r.created_at),
                                            { dateStyle: "medium" },
                                        ),
                                        list: orderedChanges(r.changes)
                                            .map(({ key }) =>
                                                tm(
                                                    `fields.${CHANGE_LABELS[key]}`,
                                                ),
                                            )
                                            .join(", "),
                                    })}
                                </p>
                                {r.status === "rejected" && r.reason && (
                                    <p>{t("reason", { reason: r.reason })}</p>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </section>
    );
}
