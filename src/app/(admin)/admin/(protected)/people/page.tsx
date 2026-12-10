import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";
import { Contact, UserPlus } from "lucide-react";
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
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { PEOPLE_PAGE_PERMISSIONS, peoplePageMode } from "@/lib/members/access";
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

/**
 * People (004 US1). The list for members.view; the name lookup only for members.lookup
 * (Treasurer, group leads and deputies: plan D24).
 */
export default async function PeoplePage({
    searchParams,
}: PageProps<"/admin/people">) {
    const user = await requireAnyPermission(PEOPLE_PAGE_PERMISSIONS);
    const mode = peoplePageMode((p) => can(user, p));
    const params = await searchParams;
    return mode === "list" ? (
        <PeopleList params={params} canAdd={can(user, "members.create")} />
    ) : (
        <PeopleLookup params={params} />
    );
}

const DONE = ["added", "erased"] as const;

async function PeopleList({
    params,
    canAdd,
}: {
    params: Record<string, string | string[] | undefined>;
    /**
     * members.create: the add button (Secretary, System admin). Nobody edits from the
     * list (plan D31): changes are suggested from the profile.
     */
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
            p.consent_on ? null : t("unconfirmed"),
        ]
            .filter(Boolean)
            .join(" · ");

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
            <select
                id={id}
                name={id}
                defaultValue={(filters[id] as string | undefined) ?? ""}
                className={FIELD}
            >
                <option value="">{empty}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </div>
    );
    const dateInput = (id: keyof PeopleFilters, label: string) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <input
                id={id}
                name={id}
                type="date"
                defaultValue={(filters[id] as string | undefined) ?? ""}
                className={FIELD}
            />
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
                    <>
                        {/* Households have no menu entry of their own (plan D27). */}
                        <Button asChild variant="outline">
                            <Link href="/admin/households">
                                {t("householdsLink")}
                            </Link>
                        </Button>
                        {canAdd && (
                            <Button asChild>
                                <Link href="/admin/people/new">
                                    <UserPlus aria-hidden />
                                    {t("addButton")}
                                </Link>
                            </Button>
                        )}
                    </>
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
                        {dateInput("baptizedFrom", t("filters.baptizedFrom"))}
                        {dateInput("baptizedTo", t("filters.baptizedTo"))}
                        {dateInput("joinedFrom", t("filters.joinedFrom"))}
                        {dateInput("joinedTo", t("filters.joinedTo"))}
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
                                        "household",
                                        "groups",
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
                                    <TableCell>
                                        {p.household_name ?? "—"}
                                    </TableCell>
                                    <TableCell>{groupsOf(p.groups)}</TableCell>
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
                                            {t("columns.household")}
                                        </dt>
                                        <dd>{p.household_name ?? "—"}</dd>
                                        <dt className="text-ink-muted">
                                            {t("columns.groups")}
                                        </dt>
                                        <dd>{groupsOf(p.groups)}</dd>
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

/**
 * Name lookup (members.lookup): the Treasurer finds a giver, a group lead finds someone in
 * the church list (plan D24). Name and household only.
 */
async function PeopleLookup({
    params,
}: {
    params: Record<string, string | string[] | undefined>;
}) {
    const t = await getTranslations("Members");
    const raw = params.q;
    const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "";
    const supabase = await createClient();
    const result = q
        ? await supabase.rpc("person_lookup", { query: q, max_results: 20 })
        : null;
    if (result?.error) throw result.error;
    const found = result?.data ?? [];

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("lookupTitle")}
                description={t("lookupIntro")}
            />
            <form
                action="/admin/people"
                className="border-line bg-surface shadow-card rounded-card flex items-end gap-3 border p-4 md:p-6"
            >
                <div className="flex flex-1 flex-col gap-1.5">
                    <label htmlFor="q" className="text-sm font-medium">
                        {t("search")}
                    </label>
                    <SearchInput
                        id="q"
                        name="q"
                        defaultValue={q}
                        placeholder={t("lookupPlaceholder")}
                        autoComplete="off"
                        className={FIELD}
                    />
                </div>
                <Button type="submit">{t("lookupButton")}</Button>
            </form>
            {q &&
                (found.length === 0 ? (
                    <div
                        role="status"
                        className="border-line bg-surface rounded-card border"
                    >
                        <EmptyState
                            icon={Contact}
                            headingLevel="h2"
                            title={t("lookupEmpty")}
                        />
                    </div>
                ) : (
                    <ul
                        className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border"
                        aria-label={t("lookupResults")}
                    >
                        {found.map((p) => (
                            <li key={p.id} data-person className="px-4 py-3">
                                <PersonCell
                                    id={p.id}
                                    name={p.full_name}
                                    sub={p.household_name ?? t("noHousehold")}
                                    nameProps={{ "data-person-name": true }}
                                />
                            </li>
                        ))}
                    </ul>
                ))}
        </div>
    );
}
