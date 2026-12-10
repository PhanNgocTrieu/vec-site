import { getFormatter, getLocale, getTranslations } from "next-intl/server";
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
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <h2 id={id} className="text-lg font-semibold">
                {title}
            </h2>
            <p className="text-muted-foreground text-sm">{intro}</p>
            <ul className="flex flex-col divide-y rounded-lg border">
                {list.map((g) => (
                    <li key={g.id} data-my-group className="p-3 text-sm">
                        <Link
                            href={href(g)}
                            className="font-medium underline-offset-4 hover:underline"
                        >
                            {name(g)}
                        </Link>
                        <p className="text-muted-foreground">
                            {t("memberCount", { count: g.memberCount })}
                            {g.relation !== "care" && (
                                <>
                                    {" · "}
                                    {t("yourRole", {
                                        role: tm(`groupRoles.${g.relation}`),
                                    })}
                                </>
                            )}
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t(`title.${kind}`)}
                </h1>
                <p className="text-muted-foreground text-sm">{t("intro")}</p>
            </div>
            {groups.length === 0 && (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {me ? t(`empty.${kind}`) : t("notLinked")}
                </p>
            )}
            {pic.length > 0 && part("pic", t("pic"), t("picIntro"), pic)}
            {care.length > 0 && part("care", t("care"), t("careIntro"), care)}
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
