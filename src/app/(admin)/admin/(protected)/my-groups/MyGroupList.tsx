import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/admin/EmptyState";
import Link from "next/link";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { myGroupOverview, type MyGroup } from "@/lib/members/my-groups";
import { createClient } from "@/lib/supabase/server";
import type { GroupKind } from "@/lib/validation/group";
import { CHANGE_LABELS, orderedChanges } from "@/lib/validation/member-change";

/** Where each kind of "my" group list lives (plan D30). */
export const MY_GROUP_LIST_PATH: Record<GroupKind, string> = {
    small_group: "/admin/my-cell-groups",
    ministry: "/admin/my-departments",
};

/**
 * My cell groups / My departments (004 US10 v1.5, plan D30): two parts, the groups the
 * user serves in as lead or deputy (PIC) and the groups reporting to them (Care). Read on
 * every load, so someone who is no longer lead, deputy or receiver loses the group at
 * once. Below: the change requests this user sent (US11) and where they stand.
 */
export async function MyGroupList({ kind }: { kind: GroupKind }) {
    const user = await requireActiveUser();
    const t = await getTranslations("MyGroups");
    const tm = await getTranslations("Members");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const [meResult, groupsAll, requestsResult] = await Promise.all([
        supabase.rpc("my_person_id"),
        myGroupOverview(supabase),
        can(user, "my_groups.access")
            ? supabase.rpc("my_member_change_requests")
            : Promise.resolve({ data: [], error: null }),
    ]);
    if (meResult.error) throw meResult.error;
    if (requestsResult.error) throw requestsResult.error;
    const me = meResult.data;
    const requests = requestsResult.data ?? [];
    const name = (g: MyGroup) =>
        (locale === "vi" ? (g.nameVi ?? g.nameEn) : (g.nameEn ?? g.nameVi)) ??
        "";
    const groups = groupsAll
        .filter((g) => g.kind === kind)
        .sort((a, b) => name(a).localeCompare(name(b), locale));
    const pic = groups.filter((g) => g.relation !== "care");
    const care = groups.filter((g) => g.relation === "care");
    // Leads and deputies work on their group in My groups; everyone else (Core Team who
    // also lead a group, and every Care group) on the group page.
    const href = (g: MyGroup) =>
        g.relation !== "care" && can(user, "my_groups.access")
            ? `/admin/my-groups/${g.id}`
            : `/admin/groups/${g.id}`;

    const part = (
        id: string,
        title: string,
        intro: string,
        list: MyGroup[],
    ) => (
        <section aria-labelledby={id} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
                <h2 id={id} className="text-heading text-xl font-semibold">
                    {title}
                </h2>
                <p className="text-ink-muted text-sm">{intro}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((g) => (
                    <li
                        key={g.id}
                        data-my-group
                        className="border-line bg-surface shadow-card rounded-card flex flex-col flex-row items-start gap-3 border p-4 text-sm transition-shadow hover:shadow-md"
                    >
                        <InitialsAvatar id={g.id} name={name(g)} />
                        <div className="flex min-w-0 flex-col">
                            <Link
                                href={href(g)}
                                className="text-heading font-semibold break-words underline-offset-4 hover:underline"
                            >
                                {name(g)}
                            </Link>
                            <p className="text-ink-muted">
                                {t("memberCount", { count: g.memberCount })}
                                {g.relation !== "care" && (
                                    <>
                                        {" · "}
                                        {t("yourRole", {
                                            role: tm(
                                                `groupRoles.${g.relation}`,
                                            ),
                                        })}
                                    </>
                                )}
                            </p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );

    return (
        <section className="flex flex-col gap-6">
            <PageHeader title={t(`title.${kind}`)} description={t("intro")} />
            {groups.length === 0 && (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        title={me ? t(`empty.${kind}`) : t("notLinked")}
                    />
                </div>
            )}
            {pic.length > 0 && part("pic", t("pic"), t("picIntro"), pic)}
            {care.length > 0 && part("care", t("care"), t("careIntro"), care)}
            {requests.length > 0 && (
                <section
                    aria-labelledby="my-requests"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="my-requests"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("myRequests")}
                    </h2>
                    <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                        {requests.map((r) => (
                            <li
                                key={r.id}
                                data-my-request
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
