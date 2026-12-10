import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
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

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };
type GroupRef = Named & { id: string; role: "lead" | "deputy" | "member" };

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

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
        <PeopleList params={params} canManage={can(user, "members.manage")} />
    ) : (
        <PeopleLookup params={params} />
    );
}

const DONE = ["added", "saved"] as const;

async function PeopleList({
    params,
    canManage,
}: {
    params: Record<string, string | string[] | undefined>;
    /** members.manage: add and edit links (Secretary, System admin). */
    canManage: boolean;
}) {
    const t = await getTranslations("Members");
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
    const done = DONE.find((d) => d === params.done);
    const editLink = (p: (typeof people)[number]) =>
        canManage && (
            <Link
                href={`/admin/people/${p.id}/edit`}
                aria-label={t("editPerson", { name: p.full_name })}
                className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
            >
                {t("edit")}
            </Link>
        );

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

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                        {t("title")}
                    </h1>
                    <p className="text-muted-foreground text-sm" role="status">
                        {t("count", { count: total })}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {/* Households have no menu entry of their own (plan D27). */}
                    <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="h-10 px-4"
                    >
                        <Link href="/admin/households">
                            {t("householdsLink")}
                        </Link>
                    </Button>
                    {canManage && (
                        <Button asChild size="lg" className="h-10 px-4">
                            <Link href="/admin/people/new">
                                {t("addButton")}
                            </Link>
                        </Button>
                    )}
                </div>
            </div>

            {done && (
                <p
                    aria-live="polite"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t(`done.${done}`)}
                </p>
            )}

            {/* GET form: the filters live in the URL and work without JavaScript. */}
            <form action="/admin/people" className="flex flex-col gap-3">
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
                    className="rounded-lg border p-3"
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
                    <Button type="submit" size="lg" className="h-10 px-4">
                        {t("apply")}
                    </Button>
                    {filtered && (
                        <Link
                            href="/admin/people"
                            className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                        >
                            {t("clear")}
                        </Link>
                    )}
                </div>
            </form>

            {people.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {filtered ? t("emptyFiltered") : t("empty")}
                </p>
            ) : (
                <>
                    {/* Phones: one card per person (a wide table would hide columns off-screen). */}
                    <ul className="flex flex-col gap-3 md:hidden">
                        {people.map((p) => (
                            <li
                                key={p.id}
                                data-person
                                className="rounded-lg border p-3 text-sm"
                            >
                                <p className="font-medium">
                                    <Link
                                        href={`/admin/people/${p.id}`}
                                        data-person-name
                                        className="underline-offset-4 hover:underline"
                                    >
                                        {p.full_name}
                                    </Link>
                                    {p.other_name && (
                                        <span className="text-muted-foreground font-normal">
                                            {" "}
                                            ({p.other_name})
                                        </span>
                                    )}
                                </p>
                                {status(p) && (
                                    <p className="text-muted-foreground text-xs">
                                        {status(p)}
                                    </p>
                                )}
                                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                                    <dt className="text-muted-foreground">
                                        {t("columns.phone")}
                                    </dt>
                                    <dd>{p.phone ?? "—"}</dd>
                                    <dt className="text-muted-foreground">
                                        {t("columns.email")}
                                    </dt>
                                    <dd className="break-all">
                                        {p.email ?? "—"}
                                    </dd>
                                    <dt className="text-muted-foreground">
                                        {t("columns.household")}
                                    </dt>
                                    <dd>{p.household_name ?? "—"}</dd>
                                    <dt className="text-muted-foreground">
                                        {t("columns.groups")}
                                    </dt>
                                    <dd>{groupsOf(p.groups)}</dd>
                                </dl>
                                {canManage && (
                                    <p className="mt-2">{editLink(p)}</p>
                                )}
                            </li>
                        ))}
                    </ul>
                    <div className="hidden overflow-x-auto rounded-lg border md:block">
                        <table className="w-full text-left text-sm">
                            <caption className="sr-only">{t("title")}</caption>
                            <thead className="bg-muted text-muted-foreground">
                                <tr>
                                    {(
                                        [
                                            "name",
                                            "phone",
                                            "email",
                                            "household",
                                            "groups",
                                        ] as const
                                    ).map((col) => (
                                        <th
                                            key={col}
                                            scope="col"
                                            className="px-3 py-2 font-medium whitespace-nowrap"
                                        >
                                            {t(`columns.${col}`)}
                                        </th>
                                    ))}
                                    {canManage && (
                                        <th scope="col" className="px-3 py-2">
                                            <span className="sr-only">
                                                {t("columns.actions")}
                                            </span>
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {people.map((p) => (
                                    <tr
                                        key={p.id}
                                        data-person
                                        className="border-t align-top"
                                    >
                                        <th
                                            scope="row"
                                            className="px-3 py-2 font-medium"
                                        >
                                            <Link
                                                href={`/admin/people/${p.id}`}
                                                data-person-name
                                                className="underline-offset-4 hover:underline"
                                            >
                                                {p.full_name}
                                            </Link>
                                            {p.other_name && (
                                                <span className="text-muted-foreground font-normal">
                                                    {" "}
                                                    ({p.other_name})
                                                </span>
                                            )}
                                            {status(p) && (
                                                <span className="text-muted-foreground block text-xs font-normal">
                                                    {status(p)}
                                                </span>
                                            )}
                                        </th>
                                        <td className="px-3 py-2 whitespace-nowrap">
                                            {p.phone ?? "—"}
                                        </td>
                                        <td className="px-3 py-2">
                                            {p.email ?? "—"}
                                        </td>
                                        <td className="px-3 py-2">
                                            {p.household_name ?? "—"}
                                        </td>
                                        <td className="px-3 py-2">
                                            {groupsOf(p.groups)}
                                        </td>
                                        {canManage && (
                                            <td className="px-3 py-2 whitespace-nowrap">
                                                {editLink(p)}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {pages > 1 && (
                        <nav
                            aria-label={t("paging")}
                            className="flex items-center justify-between gap-3 text-sm"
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
                    )}
                </>
            )}
        </section>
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
            className={cn(className, "text-brand-navy hover:underline")}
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
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("lookupTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">
                    {t("lookupIntro")}
                </p>
            </div>
            <form action="/admin/people" className="flex items-end gap-3">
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
                <Button type="submit" size="lg" className="h-10 px-4">
                    {t("lookupButton")}
                </Button>
            </form>
            {q &&
                (found.length === 0 ? (
                    <p
                        role="status"
                        className="text-muted-foreground rounded-lg border border-dashed p-6 text-center"
                    >
                        {t("lookupEmpty")}
                    </p>
                ) : (
                    <ul
                        className="flex flex-col divide-y rounded-lg border"
                        aria-label={t("lookupResults")}
                    >
                        {found.map((p) => (
                            <li key={p.id} data-person className="p-3 text-sm">
                                <p data-person-name className="font-medium">
                                    {p.full_name}
                                </p>
                                <p className="text-muted-foreground">
                                    {p.household_name ?? t("noHousehold")}
                                </p>
                            </li>
                        ))}
                    </ul>
                ))}
        </section>
    );
}
