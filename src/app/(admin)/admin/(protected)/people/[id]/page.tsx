import type { Metadata } from "next";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PastoralNotes } from "@/components/admin/pastoral/PastoralNotes";
import { Button } from "@/components/ui/button";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { HOUSEHOLD_PAGE_PERMISSIONS } from "@/lib/members/access";
import type { Precision } from "@/lib/members/milestone-date";
import { pastoralNotes } from "@/lib/members/pastoral-notes";
import { createClient } from "@/lib/supabase/server";
import { RELATIONS, type Relation } from "@/lib/validation/household";
import { AccountLink } from "./AccountLink";
import { DataRequest } from "./DataRequest";
import { MilestoneTimeline } from "./MilestoneTimeline";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("profileTitle") };
}

type Named = { name_en: string | null; name_vi: string | null };

/**
 * A person's profile (004 US2, US4): details, household, groups and the milestone
 * timeline. "Suggest changes" for someone the user is responsible for (member_change_scope,
 * plan D31), milestone changes for milestones.manage (v1.5, D32). Pastoral notes
 * (US7) only for pastoral_notes.access: without it the section is absent, no count.
 */
export default async function PersonPage({
    params,
    searchParams,
}: PageProps<"/admin/people/[id]">) {
    const user = await requireAnyPermission(HOUSEHOLD_PAGE_PERMISSIONS);
    const canMarkMilestones = can(user, "milestones.manage");
    const { id } = await params;
    const { done } = await searchParams;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Members");
    const locale = await getLocale();
    const format = await getFormatter();
    const name = (row: Named | null) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";

    const supabase = await createClient();
    const [person, groups, milestones, types, notes, scope] = await Promise.all(
        [
            // RLS: someone this user cannot read is simply not found.
            supabase
                .from("people")
                .select(
                    "id, full_name, other_name, gender, birth_date, phone, email, address, faith, activity, note, consent_on, profile_id, household_relation, households (id, name, address, people (id, full_name, household_relation))",
                )
                .eq("id", id)
                .maybeSingle(),
            supabase
                .from("group_members")
                .select("role, started_on, groups (id, kind, name_en, name_vi)")
                .eq("person_id", id)
                .is("ended_on", null),
            supabase
                .from("milestones")
                .select(
                    "id, type_code, occurred_on, precision, note, milestone_types (name_en, name_vi, archived_at)",
                )
                .eq("person_id", id)
                .order("occurred_on")
                .order("created_at"),
            supabase
                .from("milestone_types")
                .select("code, name_en, name_vi")
                .is("archived_at", null)
                .order("sort_order")
                .order("name_en"),
            pastoralNotes(supabase, user, id),
            can(user, "member_changes.request")
                ? supabase.rpc("member_change_scope", { p_person_id: id })
                : Promise.resolve({ data: false, error: null }),
        ],
    );
    if (scope.error) throw scope.error;
    const canRequest = scope.data === true;
    // The linked admin account (T015): System admin links and unlinks.
    const canLink = can(user, "users.manage");
    const [linkedAccount, freeAccounts] = canLink
        ? await Promise.all([
              person.data?.profile_id
                  ? supabase
                        .from("profiles")
                        .select("id, full_name")
                        .eq("id", person.data.profile_id)
                        .maybeSingle()
                  : Promise.resolve({ data: null, error: null }),
              supabase.rpc("unlinked_accounts"),
          ])
        : [];
    if (linkedAccount?.error) throw linkedAccount.error;
    if (freeAccounts?.error) throw freeAccounts.error;
    if (person.error) throw person.error;
    if (!person.data) notFound();
    if (groups.error) throw groups.error;
    if (milestones.error) throw milestones.error;
    if (types.error) throw types.error;
    const p = person.data;
    const household = p.households;
    // The other people of the household (RLS: only those this user may read).
    const rank = (r: string | null) => RELATIONS.indexOf(r as Relation);
    const others = (household?.people ?? [])
        .filter((o) => o.id !== p.id)
        .sort(
            (a, b) =>
                rank(a.household_relation) - rank(b.household_relation) ||
                a.full_name.localeCompare(b.full_name, locale),
        );

    const date = (value: string) =>
        // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
        format.dateTime(new Date(`${value}T12:00:00Z`), {
            dateStyle: "medium",
        });
    const info: [string, React.ReactNode][] = [
        [t("fields.otherName"), p.other_name],
        [
            t("fields.faith"),
            t(`faith.${p.faith as "believer" | "non_believer"}`),
        ],
        [
            t("fields.activity"),
            t(`activity.${p.activity as "active" | "moved_away" | "deceased"}`),
        ],
        [
            t("fields.gender"),
            p.gender ? t(`gender.${p.gender as "male" | "female"}`) : null,
        ],
        [t("fields.birthDate"), p.birth_date && date(p.birth_date)],
        [t("fields.phone"), p.phone],
        [t("fields.email"), p.email],
        [t("fields.address"), p.address ?? household?.address],
        [t("fields.note"), p.note],
        [
            t("consent"),
            p.consent_on
                ? t("consentOn", { date: date(p.consent_on) })
                : t("unconfirmed"),
        ],
        [t("adminAccount"), p.profile_id ? t("hasAdminAccount") : null],
    ];

    return (
        <section className="flex flex-col gap-8">
            <PageHeader
                title={p.full_name}
                crumbs={[{ label: t("title"), href: "/admin/people" }]}
                leading={
                    <InitialsAvatar id={p.id} name={p.full_name} size="xl" />
                }
                actions={
                    canRequest && (
                        <Button asChild>
                            <Link
                                href={`/admin/people/${p.id}/edit`}
                                aria-label={t("requestLabel", {
                                    name: p.full_name,
                                })}
                            >
                                {t("requestButton")}
                            </Link>
                        </Button>
                    )
                }
            />
            {done === "sent" && (
                <p
                    role="status"
                    className="bg-info-bg text-info-fg rounded-md p-3 text-sm"
                >
                    {t("requestSent")}
                </p>
            )}

            <section
                aria-labelledby="info"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2 id="info" className="text-heading text-xl font-semibold">
                    {t("sections.info")}
                </h2>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                    {info.map(([label, value]) => (
                        <div key={label} className="contents">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="break-words whitespace-pre-line">
                                {value || "—"}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            {canLink && (
                <section
                    aria-labelledby="account"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="account"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("sections.account")}
                    </h2>
                    <AccountLink
                        personId={p.id}
                        personName={p.full_name}
                        linked={
                            linkedAccount?.data
                                ? {
                                      id: linkedAccount.data.id,
                                      fullName: linkedAccount.data.full_name,
                                  }
                                : null
                        }
                        accounts={(freeAccounts?.data ?? []).map((a) => ({
                            id: a.id,
                            fullName: a.full_name,
                        }))}
                    />
                </section>
            )}

            <section
                aria-labelledby="household"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="household"
                    className="text-heading text-xl font-semibold"
                >
                    {t("sections.household")}
                </h2>
                {household ? (
                    <div className="flex flex-col gap-2 text-sm">
                        <p>
                            <Link
                                href={`/admin/households/${household.id}`}
                                className="text-gold-text font-medium underline underline-offset-4"
                            >
                                {household.name}
                            </Link>
                            {" · "}
                            {t(`relation.${p.household_relation as Relation}`)}
                        </p>
                        {others.length > 0 && (
                            <ul
                                aria-label={t("householdOthers")}
                                className="flex flex-col gap-1"
                            >
                                {others.map((o) => (
                                    <li key={o.id}>
                                        <Link
                                            href={`/admin/people/${o.id}`}
                                            className="underline-offset-4 hover:underline"
                                        >
                                            {o.full_name}
                                        </Link>
                                        <span className="text-muted-foreground">
                                            {" · "}
                                            {t(
                                                `relation.${o.household_relation as Relation}`,
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                ) : (
                    <p className="text-sm">{t("noHousehold")}</p>
                )}
            </section>

            <section
                aria-labelledby="groups"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2 id="groups" className="text-heading text-xl font-semibold">
                    {t("sections.groups")}
                </h2>
                {groups.data.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                        {t("noGroups")}
                    </p>
                ) : (
                    <ul className="flex flex-col gap-1 text-sm">
                        {groups.data.map((g) => (
                            <li key={g.groups?.id}>
                                <Link
                                    href={`/admin/groups/${g.groups?.id}`}
                                    className="underline-offset-4 hover:underline"
                                >
                                    {name(g.groups)}
                                </Link>
                                <span className="text-muted-foreground">
                                    {" · "}
                                    {t(
                                        `groupRoles.${g.role as "lead" | "deputy" | "member"}`,
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section
                aria-labelledby="milestones"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="milestones"
                    className="text-heading text-xl font-semibold"
                >
                    {t("sections.milestones")}
                </h2>
                <MilestoneTimeline
                    personId={p.id}
                    canManage={canMarkMilestones}
                    types={types.data.map((ty) => ({
                        code: ty.code,
                        name: name(ty),
                    }))}
                    milestones={milestones.data.map((m) => ({
                        id: m.id,
                        typeCode: m.type_code,
                        typeName: name(m.milestone_types),
                        typeArchived: m.milestone_types?.archived_at != null,
                        occurredOn: m.occurred_on,
                        precision: m.precision as Precision,
                        note: m.note,
                    }))}
                />
            </section>

            {notes && (
                <PastoralNotes
                    personId={p.id}
                    personName={p.full_name}
                    notes={notes}
                />
            )}

            {can(user, "members.erase") && (
                <section
                    aria-labelledby="data-request"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="data-request"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("sections.dataRequest")}
                    </h2>
                    <DataRequest
                        personId={p.id}
                        personName={p.full_name}
                        linked={p.profile_id !== null}
                    />
                </section>
            )}
        </section>
    );
}
