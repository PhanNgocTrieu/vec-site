import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
    AUDIT_ACTIONS,
    auditQuery,
    changedFields,
    hasAuditFilters,
    parseAuditFilters,
    startOfDay,
    startOfNextDay,
} from "@/lib/audit/filter";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// Admin pages render per request (see the admin layout).
export const instant = false;

const PAGE_SIZE = 50;

type Data = Record<string, unknown> | null;
type Named = { name_en: string; name_vi: string };

const ACTION_STYLES: Record<string, string> = {
    insert: "bg-success/10 text-success",
    update: "bg-brand-gold/15 text-brand-gold-text",
    delete: "bg-destructive/10 text-destructive",
    erase: "bg-destructive/10 text-destructive",
};

/** The audit log, newest first, with filters and paging (audit.view). */
export default async function AuditLogPage({
    searchParams,
}: PageProps<"/admin/audit-log">) {
    await requirePermission("audit.view");
    const t = await getTranslations("AuditLog");
    const format = await getFormatter();
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);

    // Reading the log goes through functions that check audit.view (plan section 3.4).
    const supabase = await createClient();
    const [actors, tables, responsibilities, titles, milestoneTypes] =
        await Promise.all([
            supabase.rpc("audit_log_actors"),
            supabase.rpc("audit_log_tables"),
            supabase.from("responsibilities").select("code, name_en, name_vi"),
            supabase.from("titles").select("id, name_en, name_vi"),
            supabase.from("milestone_types").select("code, name_en, name_vi"),
        ]);
    for (const result of [
        actors,
        tables,
        responsibilities,
        titles,
        milestoneTypes,
    ]) {
        if (result.error) throw result.error;
    }
    const filters = parseAuditFilters(await searchParams, {
        actors: actors.data!.map((a) => a.actor_id),
        tables: tables.data!.map((tb) => tb.table_name),
    });

    const entries = await supabase.rpc("audit_log_entries", {
        actor: filters.actor,
        action_name: filters.action,
        table_filter: filters.table,
        date_from: filters.from && startOfDay(filters.from),
        date_to: filters.to && startOfNextDay(filters.to),
        before_id: filters.before,
        page_size: PAGE_SIZE + 1,
    });
    if (entries.error) throw entries.error;
    const page = entries.data.slice(0, PAGE_SIZE);
    const hasOlder = entries.data.length > PAGE_SIZE;

    const responsibilityByCode = new Map(
        responsibilities.data!.map((r) => [r.code, r]),
    );
    const titleById = new Map(titles.data!.map((ti) => [ti.id, ti]));
    const milestoneTypeByCode = new Map(
        milestoneTypes.data!.map((m) => [m.code, m]),
    );
    /** The name of a named row in the user's language, falling back to the other one. */
    const rowName = (data: Record<string, unknown>) =>
        String(
            (locale === "vi"
                ? (data.name_vi ?? data.name_en)
                : (data.name_en ?? data.name_vi)) ?? "",
        ) || null;
    const tableKey = (table: string) => table.replace(".", "_");
    const tableLabel = (table: string) =>
        t.has(`tables.${tableKey(table)}`)
            ? t(`tables.${tableKey(table)}`)
            : table;

    /** What a row is about, in words: "Fake Leader: Media". */
    const subject = (entry: (typeof page)[number]) => {
        const data = ((entry.new_data ?? entry.old_data) as Data) ?? {};
        const person = (entry.user_name as string | null) ?? null;
        // Erased on request: nothing about the person is left to show.
        if (entry.action === "erase") return t("erasedPerson");
        switch (entry.table_name) {
            case "public.profiles":
                return person ?? String(data.full_name ?? entry.record_id);
            case "public.user_responsibilities": {
                const r = responsibilityByCode.get(
                    String(data.responsibility_code),
                );
                const what = r ? name(r) : String(data.responsibility_code);
                return person ? `${person}: ${what}` : what;
            }
            case "public.user_titles": {
                const ti = titleById.get(String(data.title_id));
                const what = ti ? name(ti) : t("deletedTitle");
                return person ? `${person}: ${what}` : what;
            }
            case "public.titles":
            case "public.milestone_types":
            case "public.groups":
            case "public.boards":
            case "public.board_roles":
                return rowName(data) ?? entry.record_id;
            case "public.people":
                return person ?? String(data.full_name ?? entry.record_id);
            case "public.households":
                return String(data.name ?? entry.record_id);
            case "public.milestones": {
                const m = milestoneTypeByCode.get(String(data.type_code));
                const what = m ? name(m) : String(data.type_code);
                return person ? `${person}: ${what}` : what;
            }
            // Rows about a person (the note text is never logged).
            case "public.group_members":
            case "public.board_terms":
            case "public.pastoral_notes":
                return person ?? entry.record_id;
            default:
                return entry.record_id;
        }
    };

    const value = (v: unknown) =>
        v === null || v === undefined
            ? "—"
            : typeof v === "string"
              ? v
              : JSON.stringify(v);

    const select = (
        id: string,
        label: string,
        current: string | undefined,
        options: { value: string; label: string }[],
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <select
                id={id}
                name={id}
                defaultValue={current ?? ""}
                className="border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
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
    const dateInput = (id: "from" | "to", current: string | undefined) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {t(`filters.${id}`)}
            </label>
            <input
                id={id}
                name={id}
                type="date"
                defaultValue={current ?? ""}
                className="border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
            />
        </div>
    );

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground max-w-prose text-sm">
                    {t("intro")}
                </p>
            </div>

            {/* GET form: the filters live in the URL and work without JavaScript. */}
            <form
                action="/admin/audit-log"
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
            >
                {select(
                    "actor",
                    t("filters.actor"),
                    filters.actor,
                    actors.data!.map((a) => ({
                        value: a.actor_id,
                        label: a.actor_name,
                    })),
                )}
                {select(
                    "action",
                    t("filters.action"),
                    filters.action,
                    AUDIT_ACTIONS.map((a) => ({
                        value: a,
                        label: t(`actions.${a}`),
                    })),
                )}
                {select(
                    "table",
                    t("filters.table"),
                    filters.table,
                    tables.data!.map((tb) => ({
                        value: tb.table_name,
                        label: tableLabel(tb.table_name),
                    })),
                )}
                {dateInput("from", filters.from)}
                {dateInput("to", filters.to)}
                <div className="flex items-end gap-3">
                    <Button type="submit" size="lg" className="h-10 px-4">
                        {t("apply")}
                    </Button>
                    {hasAuditFilters(filters) && (
                        <Link
                            href="/admin/audit-log"
                            className="text-brand-gold-text h-10 content-center text-sm font-medium whitespace-nowrap underline underline-offset-4"
                        >
                            {t("clear")}
                        </Link>
                    )}
                </div>
            </form>

            {page.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {hasAuditFilters(filters) ? t("emptyFiltered") : t("empty")}
                </p>
            ) : (
                <ol className="flex flex-col divide-y rounded-lg border">
                    {page.map((entry) => {
                        const changes = changedFields(
                            entry.old_data as Data,
                            entry.new_data as Data,
                        );
                        return (
                            <li
                                key={entry.id}
                                data-audit-entry={entry.id}
                                className="flex flex-col gap-1 p-3 text-sm"
                            >
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <time
                                        dateTime={entry.occurred_at}
                                        className="text-muted-foreground"
                                    >
                                        {format.dateTime(
                                            new Date(entry.occurred_at),
                                            {
                                                dateStyle: "medium",
                                                timeStyle: "medium",
                                            },
                                        )}
                                    </time>
                                    <span className="font-medium">
                                        {(entry.actor_name as string | null) ??
                                            t("system")}
                                    </span>
                                    <span
                                        className={cn(
                                            "rounded-full px-2 py-0.5 text-xs font-medium",
                                            ACTION_STYLES[entry.action],
                                        )}
                                    >
                                        {t(
                                            `actions.${entry.action as (typeof AUDIT_ACTIONS)[number]}`,
                                        )}
                                    </span>
                                </div>
                                <p data-audit-subject>
                                    <span className="text-muted-foreground">
                                        {tableLabel(entry.table_name)}
                                        {": "}
                                    </span>
                                    {subject(entry)}
                                </p>
                                {changes.length > 0 && (
                                    <details className="mt-1">
                                        <summary className="text-brand-gold-text w-fit cursor-pointer font-medium">
                                            {t("details", {
                                                count: changes.length,
                                            })}
                                        </summary>
                                        <div className="mt-2 overflow-x-auto">
                                            <table className="w-full text-left text-xs">
                                                <thead className="text-muted-foreground">
                                                    <tr>
                                                        <th
                                                            scope="col"
                                                            className="py-1 pr-3 font-medium"
                                                        >
                                                            {t("field")}
                                                        </th>
                                                        {entry.action !==
                                                            "insert" && (
                                                            <th
                                                                scope="col"
                                                                className="py-1 pr-3 font-medium"
                                                            >
                                                                {t("before")}
                                                            </th>
                                                        )}
                                                        {entry.action !==
                                                            "delete" && (
                                                            <th
                                                                scope="col"
                                                                className="py-1 font-medium"
                                                            >
                                                                {t("after")}
                                                            </th>
                                                        )}
                                                    </tr>
                                                </thead>
                                                <tbody className="font-mono">
                                                    {changes.map((c) => (
                                                        <tr
                                                            key={c.field}
                                                            className="border-t align-top"
                                                        >
                                                            <th
                                                                scope="row"
                                                                className="py-1 pr-3 font-normal"
                                                            >
                                                                {c.field}
                                                            </th>
                                                            {entry.action !==
                                                                "insert" && (
                                                                <td className="py-1 pr-3 break-all">
                                                                    {value(
                                                                        c.before,
                                                                    )}
                                                                </td>
                                                            )}
                                                            {entry.action !==
                                                                "delete" && (
                                                                <td className="py-1 break-all">
                                                                    {value(
                                                                        c.after,
                                                                    )}
                                                                </td>
                                                            )}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </details>
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}

            {(filters.before || hasOlder) && (
                <nav
                    aria-label={t("paging")}
                    className="flex flex-wrap gap-4 text-sm font-medium"
                >
                    {filters.before && (
                        <Link
                            href={`/admin/audit-log${auditQuery(filters, { before: undefined })}`}
                            className="text-brand-gold-text underline underline-offset-4"
                        >
                            {t("newest")}
                        </Link>
                    )}
                    {hasOlder && (
                        <Link
                            href={`/admin/audit-log${auditQuery(filters, { before: page.at(-1)!.id })}`}
                            className="text-brand-gold-text underline underline-offset-4"
                        >
                            {t("older")}
                        </Link>
                    )}
                </nav>
            )}
        </section>
    );
}
