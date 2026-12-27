import type { Metadata } from "next";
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
import {
    PeopleFilterForm,
    type FilterSelect,
} from "@/components/admin/people/PeopleFilterForm";
import { Button } from "@/components/ui/button";
import { SameEmailWarning } from "@/components/admin/people/SameEmailWarning";
import { peopleWithSameEmail } from "@/lib/members/same-email";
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
} from "@/lib/members/filter";
import { createClient } from "@/lib/supabase/server";
import { ConfirmConsent } from "./ConfirmConsent";
import { DeletePerson } from "./DeletePerson";
import { cn } from "@/lib/utils";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };
type GroupRef = Named & { id: string; role: "lead" | "deputy" | "member" };

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** Members: everyone in the church list (members.view); add for members.manage. */
export default async function PeoplePage({
    searchParams,
}: PageProps<"/admin/people">) {
    const user = await requirePermission("members.view");
    const params = await searchParams;
    return <PeopleList params={params} canAdd={can(user, "members.manage")} />;
}

const DONE = ["added", "deleted"] as const;

async function PeopleList({
    params,
    canAdd,
}: {
    params: Record<string, string | string[] | undefined>;
    /** members.manage: the add, export, confirm and delete buttons, and the same-email warning. Editing opens from the profile. */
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
    const [result, sameEmail] = await Promise.all([
        supabase.rpc("search_people", searchArgs(filters)),
        canAdd ? peopleWithSameEmail(supabase) : [],
    ]);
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
    // Whoever edits members confirms from the list; others read the badge.
    const consent = (p: (typeof people)[number]) => (
        <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
                tone={p.consent_on ? "success" : "warning"}
                label={t(p.consent_on ? "list.consentYes" : "list.consentNo")}
            />
            {canAdd && !p.consent_on && (
                <ConfirmConsent id={p.id} name={p.full_name} />
            )}
        </div>
    );

    // Back to the same list; the page before when this was the last row of its page.
    const listHref = peopleHref({
        ...filters,
        page: people.length === 1 && page > 1 ? page - 1 : filters.page,
    });
    const remove = (p: (typeof people)[number]) => (
        <DeletePerson
            icon
            id={p.id}
            name={p.full_name}
            doneHref={`${listHref}${listHref.includes("?") ? "&" : "?"}done=deleted`}
        />
    );

    const selects: FilterSelect[] = [
        {
            name: "group",
            label: t("filters.group"),
            value: filters.group ?? "",
            empty: t("filters.anyGroup"),
            options: groupList.map((g) => ({ value: g.id, label: name(g) })),
        },
        {
            name: "faith",
            label: t("filters.faith"),
            value: filters.faith ?? "",
            empty: t("filters.anyFaith"),
            options: FAITHS.map((f) => ({ value: f, label: t(`faith.${f}`) })),
        },
        {
            name: "activity",
            label: t("filters.activity"),
            value: filters.activity ?? "",
            empty: t("activity.active"),
            options: ACTIVITY_FILTERS.filter((a) => a !== "active").map(
                (a) => ({
                    value: a,
                    label: a === "all" ? t("activityAll") : t(`activity.${a}`),
                }),
            ),
        },
        {
            name: "gender",
            label: t("filters.gender"),
            value: filters.gender ?? "",
            empty: t("filters.anyGender"),
            options: GENDERS.map((g) => ({
                value: g,
                label: t(`gender.${g}`),
            })),
        },
        {
            name: "unconfirmed",
            label: t("columns.consent"),
            value: filters.unconfirmed ? "1" : "",
            empty: t("filters.anyConsent"),
            options: [{ value: "1", label: t("list.consentNo") }],
        },
    ];
    // The letters that have someone; all of them when the letter itself matches no one.
    const letters = people[0]?.initials;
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

            <SameEmailWarning shared={sameEmail} />

            <section
                aria-label={t("search")}
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4"
            >
                <PeopleFilterForm
                    q={filters.q ?? ""}
                    initial={filters.initial ?? ""}
                    selects={selects}
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <nav
                        aria-label={t("letters.label")}
                        className="flex flex-wrap gap-0.5"
                    >
                        <Letter
                            href={peopleHref({
                                ...filters,
                                initial: undefined,
                                page: undefined,
                            })}
                            current={!filters.initial}
                        >
                            {t("all")}
                        </Letter>
                        {ALPHABET.map((letter) => (
                            <Letter
                                key={letter}
                                href={peopleHref({
                                    ...filters,
                                    initial: letter,
                                    page: undefined,
                                })}
                                current={filters.initial === letter}
                                disabled={
                                    letters !== undefined &&
                                    !letters.includes(letter)
                                }
                            >
                                {letter}
                            </Letter>
                        ))}
                    </nav>
                    {filtered && (
                        <Link
                            href="/admin/people"
                            className="text-gold-text text-sm font-medium underline underline-offset-4"
                        >
                            {t("clear")}
                        </Link>
                    )}
                </div>
                <p className="text-ink-muted text-sm">{t("letters.hint")}</p>
            </section>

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
                                {canAdd && (
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("columns.actions")}
                                        </span>
                                    </TableHead>
                                )}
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
                                    {canAdd && (
                                        <TableCell>{remove(p)}</TableCell>
                                    )}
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
                                    {canAdd && remove(p)}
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

/** One letter of the A-Z bar; without anyone behind it, it is not a link. */
function Letter({
    href,
    current,
    disabled,
    children,
}: {
    href: string;
    current: boolean;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    const className =
        "flex h-8 min-w-7 items-center justify-center rounded-md px-1.5 text-sm font-medium";
    return disabled && !current ? (
        <span
            aria-hidden
            className={cn(className, "text-muted-foreground opacity-40")}
        >
            {children}
        </span>
    ) : (
        <Link
            href={href}
            scroll={false}
            aria-current={current ? "true" : undefined}
            className={cn(
                className,
                current
                    ? "bg-primary text-primary-foreground"
                    : "text-heading hover:bg-surface-muted",
            )}
        >
            {children}
        </Link>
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
