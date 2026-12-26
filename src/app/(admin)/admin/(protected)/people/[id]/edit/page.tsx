import { FreshForm } from "@/components/admin/FreshForm";
import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { emptyPerson } from "@/lib/validation/person";
import { PersonForm } from "../../PersonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("editTitle") };
}

type Named = { name_en: string | null; name_vi: string | null };

/** Edit a person (members.manage). */
export default async function EditPersonPage({
    params,
}: PageProps<"/admin/people/[id]/edit">) {
    await requirePermission("members.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Members");
    const locale = await getLocale();
    const name = (row: Named | null) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";

    const supabase = await createClient();
    const [person, groups] = await Promise.all([
        supabase
            .from("people")
            .select(
                "id, full_name, other_name, gender, birth_date, phone, email, address, faith, activity, note, consent_on, version, ethnicity, baptism, marital_status, married_on, village, commune, district, province, major, school, occupation, joined_on, former_church, faithful",
            )
            .eq("id", id)
            .maybeSingle(),
        // Current groups: named in the reminder when the person stops being active
        // (remind only, never remove automatically).
        supabase
            .from("group_members")
            .select("role, groups (name_en, name_vi)")
            .eq("person_id", id)
            .is("ended_on", null),
    ]);
    if (person.error) throw person.error;
    if (!person.data) notFound();
    if (groups.error) throw groups.error;
    const p = person.data;
    const memberships = groups.data.map((g) =>
        g.role === "member"
            ? name(g.groups)
            : t("groupWithRole", {
                  group: name(g.groups),
                  role: t(`groupRoles.${g.role as "lead" | "deputy"}`),
              }),
    );

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editHeading", { name: p.full_name })}
                crumbs={[
                    { label: t("title"), href: "/admin/people" },
                    { label: p.full_name, href: `/admin/people/${p.id}` },
                ]}
                description={t("requiredHint")}
            />
            <FreshForm>
                <PersonForm
                    personId={p.id}
                    version={p.version}
                    memberships={memberships}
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
                        ethnicity: p.ethnicity ?? "",
                        baptism:
                            (p.baptism as "baptized" | "not_baptized" | null) ??
                            "",
                        maritalStatus:
                            (p.marital_status as "single" | "married" | null) ??
                            "",
                        marriedOn: p.married_on ?? "",
                        village: p.village ?? "",
                        commune: p.commune ?? "",
                        district: p.district ?? "",
                        province: p.province ?? "",
                        major: p.major ?? "",
                        school: p.school ?? "",
                        occupation: p.occupation ?? "",
                        joinedOn: p.joined_on ?? "",
                        formerChurch: p.former_church ?? "",
                        faithful:
                            p.faithful === null
                                ? ""
                                : p.faithful
                                  ? "yes"
                                  : "no",
                        consent: p.consent_on !== null,
                    }}
                />
            </FreshForm>
        </section>
    );
}
