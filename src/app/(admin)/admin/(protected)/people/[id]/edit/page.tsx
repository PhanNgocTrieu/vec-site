import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { emptyPerson } from "@/lib/validation/person";
import { PersonForm } from "../../PersonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("requestTitle") };
}

type Named = { name_en: string | null; name_vi: string | null };

/**
 * Ask for changes to a person (004 US2, US11, plan D31): the person form, sent as a
 * change request. Only for someone the user is responsible for (member_change_scope);
 * anyone else is not found.
 */
export default async function EditPersonPage({
    params,
}: PageProps<"/admin/people/[id]/edit">) {
    const user = await requirePermission("member_changes.request");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Members");
    const locale = await getLocale();
    const name = (row: Named | null) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";

    const supabase = await createClient();
    const { data: inScope, error: scopeError } = await supabase.rpc(
        "member_change_scope",
        { p_person_id: id },
    );
    if (scopeError) throw scopeError;
    if (!inScope) notFound();
    const [person, groups, terms, requests] = await Promise.all([
        supabase
            .from("people")
            .select(
                "id, full_name, other_name, gender, birth_date, phone, email, address, faith, activity, note, consent_on, version",
            )
            .eq("id", id)
            .maybeSingle(),
        // Current groups and board roles: named in the reminder when the person stops
        // being active (spec: remind only, never remove automatically).
        supabase
            .from("group_members")
            .select("role, groups (name_en, name_vi)")
            .eq("person_id", id)
            .is("ended_on", null),
        supabase
            .from("board_terms")
            .select("board_roles (name_en, name_vi, boards (name_en, name_vi))")
            .eq("person_id", id)
            .is("ended_on", null),
        supabase.rpc("my_member_change_requests"),
    ]);
    if (person.error) throw person.error;
    if (!person.data) notFound();
    if (groups.error) throw groups.error;
    if (terms.error) throw terms.error;
    if (requests.error) throw requests.error;
    const p = person.data;
    const pending = requests.data.filter(
        (r) => r.person_id === id && r.status === "pending",
    ).length;

    const memberships = [
        ...groups.data.map((g) =>
            g.role === "member"
                ? name(g.groups)
                : t("groupWithRole", {
                      group: name(g.groups),
                      role: t(`groupRoles.${g.role as "lead" | "deputy"}`),
                  }),
        ),
        ...terms.data.map((term) =>
            t("boardRole", {
                role: name(term.board_roles),
                board: name(term.board_roles?.boards ?? null),
            }),
        ),
    ];

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href={`/admin/people/${p.id}`}
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToProfile", { name: p.full_name })}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("requestHeading", { name: p.full_name })}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                    {t("requestIntro")}
                </p>
                <p className="text-muted-foreground text-sm">
                    {t("requiredHint")}
                </p>
                {pending > 0 && (
                    <p className="bg-muted max-w-2xl rounded-lg p-3 text-sm">
                        {t("pendingForPerson", { count: pending })}
                    </p>
                )}
            </div>
            <PersonForm
                personId={p.id}
                version={p.version}
                memberships={memberships}
                canMarkMilestones={can(user, "milestones.manage")}
                defaults={{
                    ...emptyPerson(),
                    fullName: p.full_name,
                    otherName: p.other_name ?? "",
                    gender: (p.gender as "male" | "female" | null) ?? "",
                    birthDate: p.birth_date ?? "",
                    phone: p.phone ?? "",
                    email: p.email ?? "",
                    address: p.address ?? "",
                    faith: p.faith as "believer" | "non_believer",
                    activity: p.activity as
                        "active" | "moved_away" | "deceased",
                    note: p.note ?? "",
                    consent: p.consent_on !== null,
                }}
            />
        </section>
    );
}
