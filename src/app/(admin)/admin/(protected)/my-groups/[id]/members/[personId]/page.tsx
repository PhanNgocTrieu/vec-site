import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { MemberChangeInput } from "@/lib/validation/member-change";
import { MemberChangeForm } from "./MemberChangeForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MyGroups");
    return { title: t("suggestChange") };
}

/**
 * A group lead suggests changes to a current member's basic details (004 US11, plan D20).
 * Only for the lead of the group (not the deputy) and a current member of it; anything
 * else is not found. The record itself changes only when a reviewer approves.
 */
export default async function SuggestChangePage({
    params,
}: PageProps<"/admin/my-groups/[id]/members/[personId]">) {
    await requirePermission("my_groups.access");
    const { id, personId } = await params;
    if (
        !z.uuid().safeParse(id).success ||
        !z.uuid().safeParse(personId).success
    )
        notFound();
    const t = await getTranslations("MyGroups");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: myRole, error: roleError } = await supabase.rpc(
        "my_group_role",
        { p_group_id: id },
    );
    if (roleError) throw roleError;
    if (myRole !== "lead") notFound();

    const [groupResult, memberResult, personResult, requestsResult] =
        await Promise.all([
            supabase
                .from("groups")
                .select("name_en, name_vi")
                .eq("id", id)
                .maybeSingle(),
            supabase
                .from("group_members")
                .select("person_id")
                .eq("group_id", id)
                .eq("person_id", personId)
                .is("ended_on", null),
            supabase
                .from("people")
                .select(
                    "full_name, other_name, gender, birth_date, phone, email, address",
                )
                .eq("id", personId)
                .maybeSingle(),
            supabase.rpc("my_member_change_requests"),
        ]);
    for (const r of [groupResult, memberResult, personResult, requestsResult])
        if (r.error) throw r.error;
    const group = groupResult.data;
    const person = personResult.data;
    if (!group || !memberResult.data?.length || !person) notFound();

    const groupName =
        (locale === "vi"
            ? (group.name_vi ?? group.name_en)
            : (group.name_en ?? group.name_vi)) ?? "";
    const pending = (requestsResult.data ?? []).filter(
        (r) => r.person_id === personId && r.status === "pending",
    ).length;
    const defaults: MemberChangeInput = {
        fullName: person.full_name,
        otherName: person.other_name ?? "",
        gender: (person.gender ?? "") as MemberChangeInput["gender"],
        birthDate: person.birth_date ?? "",
        phone: person.phone ?? "",
        email: person.email ?? "",
        address: person.address ?? "",
    };

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href={`/admin/my-groups/${id}`}
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToGroup", { group: groupName })}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("changeTitle", { name: person.full_name })}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                    {t("changeIntro")}
                </p>
                {pending > 0 && (
                    <p className="bg-muted max-w-2xl rounded-lg p-3 text-sm">
                        {t("pendingForPerson", { count: pending })}
                    </p>
                )}
            </div>
            <MemberChangeForm
                groupId={id}
                personId={personId}
                defaults={defaults}
            />
        </section>
    );
}
