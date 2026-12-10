import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { UserEditForm } from "./UserEditForm";
import { UserStatus } from "./UserStatus";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };
type Status = "invited" | "active" | "disabled";

/** Edit one user: name, position, responsibilities, titles; disable or enable (users.manage). */
export default async function UserPage({
    params,
}: PageProps<"/admin/users/[id]">) {
    const manager = await requirePermission("users.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();

    const t = await getTranslations("UserEdit");
    const tUsers = await getTranslations("Users");
    const format = await getFormatter();
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    const supabase = await createClient();
    const [profile, positions, responsibilities, titles] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, position_code, status, invited_at, activated_at, disabled_at, user_titles(title_id), user_responsibilities(responsibility_code)",
            )
            .eq("id", id)
            .maybeSingle(),
        supabase.from("positions").select("code, name_en, name_vi, sort_order"),
        supabase
            .from("responsibilities")
            .select("code, name_en, name_vi, sort_order"),
        supabase
            .from("titles")
            .select("id, name_en, name_vi, sort_order, is_hidden"),
    ]);
    for (const result of [profile, positions, responsibilities, titles]) {
        if (result.error) throw result.error;
    }
    const user = profile.data;
    if (!user) notFound();

    const titleIds = user.user_titles.map((ut) => ut.title_id);
    // Hidden titles are offered only to the people who already hold them.
    const titleOptions = titles
        .data!.filter((ti) => !ti.is_hidden || titleIds.includes(ti.id))
        .sort(bySortOrder)
        .map((ti) => ({
            value: ti.id,
            label: ti.is_hidden
                ? tUsers("hiddenTitle", { name: name(ti) })
                : name(ti),
        }));
    const status = user.status as Status;
    const date = (value: string | null) =>
        value
            ? format.dateTime(new Date(value), { dateStyle: "medium" })
            : null;
    const history = [
        ["invitedAt", date(user.invited_at)],
        ["activatedAt", date(user.activated_at)],
        ["disabledAt", status === "disabled" ? date(user.disabled_at) : null],
    ] as const;

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
                <PageHeader
                    title={user.full_name}
                    crumbs={[{ label: tUsers("title"), href: "/admin/users" }]}
                    leading={
                        <InitialsAvatar
                            id={user.id}
                            name={user.full_name}
                            size="xl"
                        />
                    }
                    description={
                        <span className="break-all">
                            {user.email}
                            {user.id === manager.id && ` · ${t("you")}`}
                        </span>
                    }
                    meta={
                        <StatusBadge
                            domain="user"
                            status={status}
                            label={tUsers(`statuses.${status}`)}
                        />
                    }
                />
                <dl className="text-muted-foreground flex flex-wrap gap-x-4 text-sm">
                    {history.map(([key, value]) =>
                        value ? (
                            <div key={key} className="flex gap-1">
                                <dt>{t(key)}</dt>
                                <dd>{value}</dd>
                            </div>
                        ) : null,
                    )}
                </dl>
            </div>

            <UserEditForm
                userId={user.id}
                defaults={{
                    fullName: user.full_name,
                    positionCode: user.position_code,
                    responsibilityCodes: user.user_responsibilities.map(
                        (ur) => ur.responsibility_code,
                    ),
                    titleIds,
                }}
                positions={positions.data!.sort(bySortOrder).map((p) => ({
                    value: p.code,
                    label: name(p),
                }))}
                responsibilities={responsibilities
                    .data!.sort(bySortOrder)
                    .map((r) => ({ value: r.code, label: name(r) }))}
                titles={titleOptions}
            />

            <UserStatus
                userId={user.id}
                fullName={user.full_name}
                disabled={status === "disabled"}
                isSelf={user.id === manager.id}
            />
        </section>
    );
}
