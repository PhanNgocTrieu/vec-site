import type { Metadata } from "next";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SameEmailWarning } from "@/components/admin/people/SameEmailWarning";
import { peopleWithSameEmail } from "@/lib/members/same-email";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AccountLink } from "./AccountLink";
import { Milestones } from "./Milestones";
import { DeletePerson } from "../DeletePerson";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("profileTitle") };
}

type Named = { name_en: string | null; name_vi: string | null };

/**
 * A person's profile: details and groups. Edit for members.manage; the linked admin
 * account for users.manage.
 */
export default async function PersonPage({
    params,
    searchParams,
}: PageProps<"/admin/people/[id]">) {
    const user = await requirePermission("members.view");
    const canEdit = can(user, "members.manage");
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
    const [person, groups] = await Promise.all([
        // RLS: someone this user cannot read is simply not found.
        supabase
            .from("people")
            .select(
                "id, full_name, other_name, gender, birth_date, phone, email, address, faith, activity, note, consent_on, profile_id, ethnicity, baptism, marital_status, married_on, village, commune, district, province, major, school, occupation, joined_on, former_church, faithful",
            )
            .eq("id", id)
            .maybeSingle(),
        supabase
            .from("group_members")
            .select("role, started_on, groups (id, kind, name_en, name_vi)")
            .eq("person_id", id)
            .is("ended_on", null),
    ]);
    // The linked admin account: System admin links and unlinks.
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
    const p = person.data;
    const sameEmail =
        canEdit && p.email ? await peopleWithSameEmail(supabase, p.email) : [];

    const date = (value: string) =>
        // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
        format.dateTime(new Date(`${value}T12:00:00Z`), {
            dateStyle: "medium",
        });
    type Row = [string, React.ReactNode];
    // The person's information in groups of related fields; a blank shows "-".
    const groupsOfInfo: { key: string; title: string; rows: Row[] }[] = [
        {
            key: "personal",
            title: t("profile.personal"),
            rows: [
                [t("fields.otherName"), p.other_name],
                [
                    t("fields.gender"),
                    p.gender
                        ? t(`gender.${p.gender as "male" | "female"}`)
                        : null,
                ],
                [t("fields.birthDate"), p.birth_date && date(p.birth_date)],
                [t("fields.ethnicity"), p.ethnicity],
                [
                    t("fields.maritalStatus"),
                    p.marital_status &&
                        t(
                            `maritalStatus.${p.marital_status as "single" | "married"}`,
                        ),
                ],
                [t("fields.marriedOn"), p.married_on && date(p.married_on)],
            ],
        },
        {
            key: "contact",
            title: t("profile.contact"),
            rows: [
                [t("fields.phone"), p.phone],
                [t("fields.email"), p.email],
            ],
        },
        {
            key: "address",
            title: t("profile.address"),
            rows: [
                [t("fields.address"), p.address],
                [t("fields.village"), p.village],
                [t("fields.commune"), p.commune],
                [t("fields.district"), p.district],
                [t("fields.province"), p.province],
            ],
        },
        {
            key: "church",
            title: t("sections.church"),
            rows: [
                [
                    t("fields.faith"),
                    t(`faith.${p.faith as "believer" | "non_believer"}`),
                ],
                [
                    t("fields.activity"),
                    t(
                        `activity.${p.activity as "active" | "moved_away" | "deceased"}`,
                    ),
                ],
                [
                    t("fields.baptism"),
                    p.baptism &&
                        t(
                            `baptism.${p.baptism as "baptized" | "not_baptized"}`,
                        ),
                ],
                [
                    t("fields.faithful"),
                    p.faithful === null
                        ? null
                        : t(`faithful.${p.faithful ? "yes" : "no"}`),
                ],
                [t("fields.joinedOn"), p.joined_on && date(p.joined_on)],
                [t("fields.formerChurch"), p.former_church],
            ],
        },
        {
            key: "education",
            title: t("profile.education"),
            rows: [
                [t("fields.school"), p.school],
                [t("fields.major"), p.major],
                [t("fields.occupation"), p.occupation],
            ],
        },
        {
            key: "other",
            title: t("profile.other"),
            rows: [
                [t("fields.note"), p.note],
                [
                    t("consent"),
                    p.consent_on
                        ? t("consentOn", { date: date(p.consent_on) })
                        : t("unconfirmed"),
                ],
                [t("adminAccount"), p.profile_id ? t("hasAdminAccount") : null],
            ],
        },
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
                    canEdit && (
                        <>
                            <Button asChild>
                                <Link
                                    href={`/admin/people/${p.id}/edit`}
                                    aria-label={t("editLabel", {
                                        name: p.full_name,
                                    })}
                                >
                                    {t("editButton")}
                                </Link>
                            </Button>
                            <DeletePerson
                                id={p.id}
                                name={p.full_name}
                                doneHref="/admin/people?done=deleted"
                            />
                        </>
                    )
                }
            />
            {done === "saved" && (
                <p
                    role="status"
                    className="bg-info-bg text-info-fg rounded-md p-3 text-sm"
                >
                    {t("done.saved")}
                </p>
            )}

            <SameEmailWarning shared={sameEmail} currentId={p.id} />

            <section
                aria-labelledby="info"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2 id="info" className="text-heading text-xl font-semibold">
                    {t("sections.info")}
                </h2>
                <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
                    {groupsOfInfo.map((group) => (
                        <section
                            key={group.key}
                            data-info-group={group.key}
                            aria-labelledby={`info-${group.key}`}
                            className="border-line flex flex-col gap-2 border-t pt-4"
                        >
                            <h3
                                id={`info-${group.key}`}
                                className="text-heading text-base font-semibold"
                            >
                                {group.title}
                            </h3>
                            <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[minmax(9rem,auto)_1fr]">
                                {group.rows.map(([label, value]) => (
                                    <div key={label} className="contents">
                                        <dt className="text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd className="break-words whitespace-pre-line">
                                            {value || "-"}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                </div>
            </section>

            <Milestones personId={p.id} canManage={canEdit} />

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
        </section>
    );
}
