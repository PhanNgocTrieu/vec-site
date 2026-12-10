import { UserPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { Users } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    filterUsers,
    hasFilters,
    parseUserFilters,
    USER_STATUSES,
} from "@/lib/users/filter";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };

/** User list with filters by title, position, responsibility and status (users.manage). */
export default async function UsersPage({
    searchParams,
}: PageProps<"/admin/users">) {
    await requirePermission("users.manage");
    const t = await getTranslations("Users");
    const tAdmin = await getTranslations("Admin");
    const tInvite = await getTranslations("Invite");
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    // Acting as the signed-in manager: RLS returns every profile only with users.manage.
    const supabase = await createClient();
    const [positions, responsibilities, titles, profiles, linked] =
        await Promise.all([
            supabase
                .from("positions")
                .select("code, name_en, name_vi, sort_order"),
            supabase
                .from("responsibilities")
                .select("code, name_en, name_vi, sort_order"),
            supabase
                .from("titles")
                .select("id, name_en, name_vi, sort_order, is_hidden"),
            supabase
                .from("profiles")
                .select(
                    "id, full_name, email, position_code, status, user_titles(title_id), user_responsibilities(responsibility_code)",
                ),
            // The person record each account is linked to (T015; RLS: members.view).
            supabase
                .from("people")
                .select("id, full_name, profile_id")
                .not("profile_id", "is", null),
        ]);
    for (const result of [
        positions,
        responsibilities,
        titles,
        profiles,
        linked,
    ]) {
        if (result.error) throw result.error;
    }
    const personOf = new Map(
        linked.data!.map((p) => [
            p.profile_id,
            { id: p.id, name: p.full_name },
        ]),
    );
    const positionList = positions.data!.sort(bySortOrder);
    const responsibilityList = responsibilities.data!.sort(bySortOrder);
    const titleList = titles.data!.sort(bySortOrder);
    const positionName = new Map(positionList.map((p) => [p.code, name(p)]));
    const responsibilityByCode = new Map(
        responsibilityList.map((r) => [r.code, r]),
    );
    const titleById = new Map(titleList.map((ti) => [ti.id, ti]));

    const filters = parseUserFilters(await searchParams, {
        titles: titleList.map((ti) => ti.id),
        positions: positionList.map((p) => p.code),
        responsibilities: responsibilityList.map((r) => r.code),
    });

    const collator = new Intl.Collator(locale);
    const all = profiles.data!.map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        positionCode: p.position_code,
        status: p.status,
        titleIds: p.user_titles.map((ut) => ut.title_id),
        responsibilityCodes: p.user_responsibilities.map(
            (ur) => ur.responsibility_code,
        ),
    }));
    const users = filterUsers(all, filters).sort((a, b) =>
        collator.compare(a.fullName, b.fullName),
    );
    const names = (rows: (Named | undefined)[]) =>
        rows
            .filter((r): r is Named => !!r)
            .sort(bySortOrder)
            .map(name)
            .join(", ") || "—";

    const statusBadge = (status: string) => (
        <StatusBadge
            domain="user"
            status={status}
            label={t(`statuses.${status as (typeof USER_STATUSES)[number]}`)}
        />
    );
    // The name opens the edit page.
    const nameLink = (u: (typeof users)[number]) => (
        <Link
            href={`/admin/users/${u.id}`}
            className="text-ink underline-offset-4 hover:underline"
        >
            {u.fullName}
        </Link>
    );
    // The person record the account is linked to (T015), shown below the name.
    const personLink = (u: (typeof users)[number]) => {
        const person = personOf.get(u.id);
        return (
            person && (
                <Link
                    href={`/admin/people/${person.id}`}
                    data-user-person
                    className="text-ink-muted block text-sm font-normal underline-offset-4 hover:underline"
                >
                    {t("personRecord", { name: person.name })}
                </Link>
            )
        );
    };
    const titlesOf = (u: (typeof users)[number]) =>
        names(u.titleIds.map((id) => titleById.get(id)));
    const responsibilitiesOf = (u: (typeof users)[number]) =>
        names(u.responsibilityCodes.map((c) => responsibilityByCode.get(c)));

    const select = (
        id: string,
        label: string,
        value: string | undefined,
        options: { value: string; label: string }[],
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <select
                id={id}
                name={id}
                defaultValue={value ?? ""}
                className={`${NATIVE_FIELD} h-10`}
            >
                <option value="">{t("all")}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </div>
    );

    // Name with initials, the linked person record below (T015).
    const who = (u: (typeof users)[number]) => (
        <span className="flex min-w-0 items-center gap-3">
            <InitialsAvatar id={u.id} name={u.fullName} size="lg" />
            <span className="flex min-w-0 flex-col">
                <span data-user-name className="font-semibold">
                    {nameLink(u)}
                </span>
                {personLink(u)}
            </span>
        </span>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={
                    <span role="status">
                        {t("count", { count: users.length })}
                    </span>
                }
                actions={
                    <Button asChild>
                        <Link href="/admin/users/invite">
                            <UserPlus aria-hidden />
                            {tInvite("inviteButton")}
                        </Link>
                    </Button>
                }
            />

            {/* GET form: the filters live in the URL and work without JavaScript. */}
            <form
                action="/admin/users"
                className="border-line bg-surface shadow-card rounded-card grid gap-3 border p-4 sm:grid-cols-2 md:p-6 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
            >
                {select(
                    "title",
                    t("filters.title"),
                    filters.title,
                    titleList.map((ti) => ({
                        value: ti.id,
                        label: ti.is_hidden
                            ? t("hiddenTitle", { name: name(ti) })
                            : name(ti),
                    })),
                )}
                {select(
                    "position",
                    t("filters.position"),
                    filters.position,
                    positionList.map((p) => ({
                        value: p.code,
                        label: name(p),
                    })),
                )}
                {select(
                    "responsibility",
                    t("filters.responsibility"),
                    filters.responsibility,
                    responsibilityList.map((r) => ({
                        value: r.code,
                        label: name(r),
                    })),
                )}
                {select(
                    "status",
                    t("filters.status"),
                    filters.status,
                    USER_STATUSES.map((s) => ({
                        value: s,
                        label: t(`statuses.${s}`),
                    })),
                )}
                <div className="flex items-end gap-3">
                    <Button type="submit">{t("apply")}</Button>
                    {hasFilters(filters) && (
                        <Link
                            href="/admin/users"
                            className="text-gold-text h-10 content-center text-sm font-medium underline underline-offset-4"
                        >
                            {t("clear")}
                        </Link>
                    )}
                </div>
            </form>

            <DataTableCard
                headingId="user-list"
                title={tAdmin("listTitle")}
                count={users.length}
                empty={
                    users.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            headingLevel="h3"
                            title={
                                hasFilters(filters)
                                    ? t("emptyFiltered")
                                    : t("empty")
                            }
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">{t("title")}</caption>
                        <TableHeader>
                            <TableRow>
                                {(
                                    [
                                        "name",
                                        "email",
                                        "titles",
                                        "position",
                                        "responsibilities",
                                        "status",
                                    ] as const
                                ).map((col) => (
                                    <TableHead key={col} scope="col">
                                        {t(`columns.${col}`)}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {users.map((u) => (
                                <TableRow key={u.id} data-user>
                                    <th
                                        scope="row"
                                        className="h-14 px-4 py-2 text-left align-middle font-normal"
                                    >
                                        {who(u)}
                                    </th>
                                    <TableCell className="break-all">
                                        {u.email}
                                    </TableCell>
                                    <TableCell>{titlesOf(u)}</TableCell>
                                    <TableCell className="whitespace-nowrap">
                                        {positionName.get(u.positionCode)}
                                    </TableCell>
                                    <TableCell>
                                        {responsibilitiesOf(u)}
                                    </TableCell>
                                    <TableCell>
                                        {statusBadge(u.status)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {users.map((u) => (
                            <RowCard key={u.id}>
                                <div data-user className="flex flex-col gap-2">
                                    <div className="flex items-start justify-between gap-2">
                                        {who(u)}
                                        {statusBadge(u.status)}
                                    </div>
                                    <p className="text-ink-muted text-sm break-all">
                                        {u.email}
                                    </p>
                                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                                        <dt className="text-ink-muted">
                                            {t("columns.position")}
                                        </dt>
                                        <dd>
                                            {positionName.get(u.positionCode)}
                                        </dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.titles")}
                                        </dt>
                                        <dd>{titlesOf(u)}</dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.responsibilities")}
                                        </dt>
                                        <dd>{responsibilitiesOf(u)}</dd>
                                    </dl>
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
