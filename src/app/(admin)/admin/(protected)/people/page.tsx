import type { Metadata } from "next";
import { NativeSelect } from "@/components/ui/native-select";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";
import { Contact, Download, UserPlus } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { PersonCell } from "@/components/admin/PersonCell";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { SearchInput } from "@/components/admin/people/SearchInput";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import {
    ACTIVITY_FILTERS,
    FAITHS,
    GENDERS,
    hasPeopleFilters,
    pageCount,
    parsePeopleFilters,
    peopleHref,
    searchArgs,
    type PeopleFilters,
} from "@/lib/members/filter";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { NATIVE_FIELD } from "@/components/ui/native-field";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };
type GroupRef = Named & { id: string; role: "lead" | "deputy" | "member" };

const FIELD = `${NATIVE_FIELD} h-10 w-full`;

/** Members: everyone in the church list (members.view); add for members.manage. */
export default async function PeoplePage({
    searchParams,
}: PageProps<"/admin/people">) {
    const user = await requirePermission("members.view");
    const params = await searchParams;
    return <PeopleList params={params} canAdd={can(user, "members.manage")} />;
}

const DONE = ["added"] as const;

async function PeopleList({
    params,
    canAdd,
}: {
    params: Record<string, string | string[] | undefined>;
    /** members.manage: the add and export buttons. Editing opens from the profile. */
    canAdd: boolean;
}) {
    const t = await getTranslations("Members");
    const tAdmin = await getTranslations("Admin");
    const locale = await getLocale();
    const name = (row: Named) =>
        (locale === "vi"
            ? (row.name_vi ?? row.name_en)
            : (row.name_en ?? row.name_vi)) ?? "";

    const supabase = await createClient();
    // RLS: everyone with groups.view sees all groups.
    const groups = await supabase
        .from("groups")
        .select("id, kind, name_en, name_vi")
        .is("archived_at", null);
    if (groups.error) throw groups.error;
    const groupList = groups.data.sort((a, b) =>
        a.kind === b.kind
            ? name(a).localeCompare(name(b), locale)
            : a.kind.localeCompare(b.kind),
    );

    const filters = parsePeopleFilters(params, {
        groups: groupList.map((g) => g.id),
    });
    const result = await supabase.rpc("search_people", searchArgs(filters));
    if (result.error) throw result.error;
    const people = result.data;
    const total = Number(people[0]?.total_count ?? 0);
    const pages = pageCount(total);
    const page = filters.page ?? 1;
    const filtered = hasPeopleFilters(filters);

    const groupsOf = (groups: unknown) =>
        (groups as GroupRef[])
            .map((g) =>
                g.role === "member"
                    ? name(g)
                    : t("groupWithRole", {
                          group: name(g),
                          role: t(`groupRoles.${g.role}`),
                      }),
            )
            .join(", ") || "—";
    const status = (p: (typeof people)[number]) =>
        [
            p.faith === "non_believer" ? t("faith.non_believer") : null,
            p.activity !== "active"
                ? t(`activity.${p.activity as "moved_away" | "deceased"}`)
                : null,
        ]
            .filter(Boolean)
            .join(" · ");

    // Faithful and consent, as badges (the word says it, the colour only helps).
    const faithful = (p: (typeof people)[number]) =>
        p.faithful === null ? (
            "—"
        ) : (
            <StatusBadge
                tone={p.faithful ? "success" : "neutral"}
                label={t(p.faithful ? "list.faithfulYes" : "list.faithfulNo")}
            />
        );
    const consent = (p: (typeof people)[number]) => (
        <StatusBadge
            tone={p.consent_on ? "success" : "warning"}
            label={t(p.consent_on ? "list.consentYes" : "list.consentNo")}
        />
    );

    const select = (
        id: keyof PeopleFilters,
        label: string,
        options: { value: string; label: string }[],
        empty = t("all"),
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <NativeSelect
                id={id}
                name={id}
                defaultValue={(filters[id] as string | undefined) ?? ""}
                className="w-full"
            >
                <option value="">{empty}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </NativeSelect>
        </div>
    );
    const nameSub = (p: (typeof people)[number]) =>
        [p.other_name && `(${p.other_name})`, status(p)]
            .filter(Boolean)
            .join(" · ") || undefined;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={
                    <span role="status">{t("count", { count: total })}</span>
                }
                actions={
                    canAdd && (
                        <>
                            {/* A plain link: a file, not a page to navigate to. */}
                            <Button asChild variant="outline">
                                <a href="/admin/people/export" download>
                                    <Download aria-hidden />
                                    {t("exportButton")}
                                </a>
                            </Button>
                            <Button asChild>
                                <Link href="/admin/people/new">
                                    <UserPlus aria-hidden />
                                    {t("addButton")}
                                </Link>
                            </Button>
                        </>
                    )
                }
            />

            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>

            {/* GET form: the filters live in the URL and work without JavaScript. */}
            <form
                action="/admin/people"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:p-6"
            >
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="q" className="text-sm font-medium">
                        {t("search")}
                    </label>
                    <SearchInput
                        id="q"
                        name="q"
                        defaultValue={filters.q}
                        placeholder={t("searchPlaceholder")}
                        autoComplete="off"
                        className={FIELD}
                    />
                </div>
                <details
                    className="border-line rounded-md border p-3"
                    open={Object.keys(filters).some(
                        (k) => k !== "q" && k !== "page",
                    )}
                >
                    <summary className="cursor-pointer text-sm font-medium">
                        {t("moreFilters")}
                    </summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {select(
                            "faith",
                            t("filters.faith"),
                            FAITHS.map((f) => ({
                                value: f,
                                label: t(`faith.${f}`),
                            })),
                        )}
                        {select(
                            "activity",
                            t("filters.activity"),
                            ACTIVITY_FILTERS.filter((a) => a !== "active").map(
                                (a) => ({
                                    value: a,
                                    label:
                                        a === "all"
                                            ? t("activityAll")
                                            : t(`activity.${a}`),
                                }),
                            ),
                            t("activity.active"),
                        )}
                        {select(
                            "gender",
                            t("filters.gender"),
                            GENDERS.map((g) => ({
                                value: g,
                                label: t(`gender.${g}`),
                            })),
                        )}
                        {select(
                            "group",
                            t("filters.group"),
                            groupList.map((g) => ({
                                value: g.id,
                                label: name(g),
                            })),
                        )}
                        <label className="flex items-center gap-2 text-sm sm:col-span-2">
                            <input
                                type="checkbox"
                                name="unconfirmed"
                                value="1"
                                defaultChecked={filters.unconfirmed}
                                className="size-4"
                            />
                            {t("filters.unconfirmed")}
                        </label>
                    </div>
                </details>
                <div className="flex items-center gap-3">
                    <Button type="submit">{t("apply")}</Button>
                    {filtered && (
                        <Link
                            href="/admin/people"
                            className="text-gold-text text-sm font-medium underline underline-offset-4"
                        >
                            {t("clear")}
                        </Link>
                    )}
                </div>
            </form>

            <DataTableCard
                headingId="people-list"
                title={tAdmin("listTitle")}
                count={total}
                empty={
                    people.length === 0 ? (
                        <EmptyState
                            icon={Contact}
                            headingLevel="h3"
                            title={filtered ? t("emptyFiltered") : t("empty")}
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
                                        "phone",
                                        "email",
                                        "groups",
                                        "faithful",
                                        "consent",
                                    ] as const
                                ).map((col) => (
                                    <TableHead key={col} scope="col">
                                        {t(`columns.${col}`)}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {people.map((p) => (
                                <TableRow key={p.id} data-person>
                                    <th
                                        scope="row"
                                        className="h-14 max-w-xs px-4 py-2 text-left align-middle font-normal"
                                    >
                                        <PersonCell
                                            id={p.id}
                                            name={p.full_name}
                                            href={`/admin/people/${p.id}`}
                                            sub={nameSub(p)}
                                            nameProps={{
                                                "data-person-name": true,
                                            }}
                                        />
                                    </th>
                                    <TableCell className="tabular whitespace-nowrap">
                                        {p.phone ?? "—"}
                                    </TableCell>
                                    <TableCell className="break-all">
                                        {p.email ?? "—"}
                                    </TableCell>
                                    <TableCell>{groupsOf(p.groups)}</TableCell>
                                    <TableCell
                                        data-person-faithful
                                        className="whitespace-nowrap"
                                    >
                                        {faithful(p)}
                                    </TableCell>
                                    <TableCell
                                        data-person-consent
                                        className="whitespace-nowrap"
                                    >
                                        {consent(p)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {people.map((p) => (
                            <RowCard key={p.id}>
                                <div
                                    data-person
                                    className="flex flex-col gap-2"
                                >
                                    <PersonCell
                                        id={p.id}
                                        name={p.full_name}
                                        href={`/admin/people/${p.id}`}
                                        sub={nameSub(p)}
                                        nameProps={{ "data-person-name": true }}
                                    />
                                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                                        <dt className="text-ink-muted">
                                            {t("columns.phone")}
                                        </dt>
                                        <dd>{p.phone ?? "—"}</dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.email")}
                                        </dt>
                                        <dd className="break-all">
                                            {p.email ?? "—"}
                                        </dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.groups")}
                                        </dt>
                                        <dd>{groupsOf(p.groups)}</dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.faithful")}
                                        </dt>
                                        <dd>{faithful(p)}</dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.consent")}
                                        </dt>
                                        <dd>{consent(p)}</dd>
                                    </dl>
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
                footer={
                    pages > 1 ? (
                        <nav
                            aria-label={t("paging")}
                            className="flex w-full items-center justify-between gap-3 text-sm"
                        >
                            <PageLink
                                href={peopleHref({
                                    ...filters,
                                    page: page - 1,
                                })}
                                disabled={page <= 1}
                            >
                                {t("previous")}
                            </PageLink>
                            <span>{t("pageOf", { page, pages })}</span>
                            <PageLink
                                href={peopleHref({
                                    ...filters,
                                    page: page + 1,
                                })}
                                disabled={page >= pages}
                            >
                                {t("next")}
                            </PageLink>
                        </nav>
                    ) : undefined
                }
            />
        </div>
    );
}

function PageLink({
    href,
    disabled,
    children,
}: {
    href: string;
    disabled: boolean;
    children: React.ReactNode;
}) {
    const className = "font-medium underline-offset-4";
    return disabled ? (
        <span aria-disabled className={cn(className, "text-muted-foreground")}>
            {children}
        </span>
    ) : (
        <Link
            href={href}
            className={cn(className, "text-heading hover:underline")}
        >
            {children}
        </Link>
    );
}
