import { FreshForm } from "@/components/admin/FreshForm";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { avatarSrc } from "@/lib/users/avatar";
import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { SYSTEM_ADMIN } from "@/lib/users/system-admin";
import { UserEditForm } from "./UserEditForm";
import { RemoveUser } from "./RemoveUser";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };
type Status = "invited" | "active";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("UserEdit");
    return { title: t("title") };
}

/**
 * Edit one user: position, responsibilities; remove them (users.manage). A System
 * admin is edited only by a System admin (users.manage_admins): others read a notice.
 */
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
    const [profile, positions, responsibilities, person] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, position_code, status, avatar_path, invited_at, activated_at, user_responsibilities(responsibility_code)",
            )
            .eq("id", id)
            .maybeSingle(),
        supabase.from("positions").select("code, name_en, name_vi, sort_order"),
        supabase
            .from("responsibilities")
            .select("code, name_en, name_vi, sort_order"),
        // Their member record, which holds the name (every account has one).
        supabase.from("people").select("id").eq("profile_id", id).maybeSingle(),
    ]);
    for (const result of [profile, positions, responsibilities, person]) {
        if (result.error) throw result.error;
    }
    const user = profile.data;
    if (!user) notFound();

    const canManageAdmins = can(manager, "users.manage_admins");
    const locked =
        !canManageAdmins &&
        user.user_responsibilities.some(
            (ur) => ur.responsibility_code === SYSTEM_ADMIN,
        );
    const status = user.status as Status;
    const date = (value: string | null) =>
        value
            ? format.dateTime(new Date(value), { dateStyle: "medium" })
            : null;
    const history = [
        ["invitedAt", date(user.invited_at)],
        ["activatedAt", date(user.activated_at)],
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
                            src={avatarSrc(user.avatar_path)}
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
                {person.data && (
                    <p className="text-muted-foreground text-sm">
                        {t.rich("nameFromMember", {
                            link: (chunks) => (
                                <Link
                                    href={`/admin/people/${person.data!.id}`}
                                    className="text-heading font-medium underline underline-offset-4"
                                >
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </p>
                )}
            </div>

            {locked ? (
                <p
                    role="note"
                    className="border-line bg-surface shadow-card rounded-card max-w-xl border p-4 text-sm md:p-6"
                >
                    {t("systemAdminLocked")}
                </p>
            ) : (
                <FreshForm>
                    <UserEditForm
                        userId={user.id}
                        defaults={{
                            positionCode: user.position_code,
                            responsibilityCodes: user.user_responsibilities.map(
                                (ur) => ur.responsibility_code,
                            ),
                        }}
                        positions={positions
                            .data!.sort(bySortOrder)
                            .map((p) => ({
                                value: p.code,
                                label: name(p),
                            }))}
                        responsibilities={responsibilities
                            .data!.sort(bySortOrder)
                            .filter(
                                (r) =>
                                    canManageAdmins || r.code !== SYSTEM_ADMIN,
                            )
                            .map((r) => ({ value: r.code, label: name(r) }))}
                    />
                </FreshForm>
            )}

            {!locked && user.id !== manager.id && (
                <RemoveUser userId={user.id} fullName={user.full_name} />
            )}
        </section>
    );
}
