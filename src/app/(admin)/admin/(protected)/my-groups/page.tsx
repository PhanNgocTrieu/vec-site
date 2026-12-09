import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { GroupKind, GroupRole } from "@/lib/validation/group";
import { orderedChanges } from "@/lib/validation/member-change";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MyGroups");
    return { title: t("title") };
}

/**
 * My groups (004 US10, plan D18, D19): the groups whose lead or deputy is the person
 * record linked to this account, not archived. Read on every load, so someone who is no
 * longer lead or deputy loses the group at once. Below: the change requests this user
 * sent (US11) and where they stand.
 */
export default async function MyGroupsPage() {
    await requirePermission("my_groups.access");
    const t = await getTranslations("MyGroups");
    const tg = await getTranslations("Groups");
    const tm = await getTranslations("Members");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const [meResult, requestsResult] = await Promise.all([
        supabase.rpc("my_person_id"),
        supabase.rpc("my_member_change_requests"),
    ]);
    if (meResult.error) throw meResult.error;
    if (requestsResult.error) throw requestsResult.error;
    const me = meResult.data;
    const requests = requestsResult.data;

    let groups: {
        id: string;
        name: string;
        kind: GroupKind;
        role: GroupRole;
        count: number;
    }[] = [];
    if (me) {
        const { data, error } = await supabase
            .from("group_members")
            .select(
                "role, groups!inner (id, kind, name_en, name_vi, archived_at, group_members (ended_on))",
            )
            .eq("person_id", me)
            .in("role", ["lead", "deputy"])
            .is("ended_on", null)
            .is("groups.archived_at", null)
            .is("groups.group_members.ended_on", null);
        if (error) throw error;
        groups = data
            .map((m) => ({
                id: m.groups.id,
                name:
                    (locale === "vi"
                        ? (m.groups.name_vi ?? m.groups.name_en)
                        : (m.groups.name_en ?? m.groups.name_vi)) ?? "",
                kind: m.groups.kind as GroupKind,
                role: m.role as GroupRole,
                count: m.groups.group_members.length,
            }))
            .sort((a, b) => a.name.localeCompare(b.name, locale));
    }

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground text-sm">{t("intro")}</p>
            </div>
            {groups.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {me ? t("empty") : t("notLinked")}
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                    {groups.map((g) => (
                        <li key={g.id} data-my-group className="p-3 text-sm">
                            <Link
                                href={`/admin/my-groups/${g.id}`}
                                className="font-medium underline-offset-4 hover:underline"
                            >
                                {g.name}
                            </Link>
                            <p className="text-muted-foreground">
                                {tg(`kind.${g.kind}`)}
                                {" · "}
                                {t("memberCount", { count: g.count })}
                                {" · "}
                                {t("yourRole", {
                                    role: tm(`groupRoles.${g.role}`),
                                })}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
            {requests.length > 0 && (
                <section
                    aria-labelledby="my-requests"
                    className="flex flex-col gap-3"
                >
                    <h2 id="my-requests" className="text-lg font-semibold">
                        {t("myRequests")}
                    </h2>
                    <ul className="flex flex-col divide-y rounded-lg border">
                        {requests.map((r) => (
                            <li
                                key={r.id}
                                data-my-request
                                className="flex flex-col gap-0.5 p-3 text-sm"
                            >
                                <p className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-medium">
                                        {r.person_name}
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
                                            `requestStatus.${r.status as "pending" | "approved" | "rejected"}`,
                                        )}
                                    </span>
                                </p>
                                <p className="text-muted-foreground">
                                    {t("sentOn", {
                                        date: format.dateTime(
                                            new Date(r.created_at),
                                            { dateStyle: "medium" },
                                        ),
                                    })}
                                    {" · "}
                                    {t("changedFields", {
                                        list: orderedChanges(r.changes)
                                            .map(({ field }) =>
                                                tm(`fields.${field}`),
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
