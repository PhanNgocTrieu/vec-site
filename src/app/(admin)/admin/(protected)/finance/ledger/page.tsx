import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeftRight, BookOpenText, Plus } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatDay, formatMonth } from "@/lib/finance/format";
import {
    LEDGER_KINDS,
    balancesBy,
    monthParam,
    nextMonth,
    signedAmount,
} from "@/lib/finance/ledger";
import { formatVnd } from "@/lib/finance/money";
import { todayInVietnam } from "@/lib/finance/periods";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TX_COLUMNS, donorNames, ledgerChoices } from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.ledger");
    return { title: t("title") };
}

const DONE = ["added", "saved", "voided", "transferred"] as const;

const pick = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : "";

/**
 * The ledger (006 US4, US5) for finance viewers: one month at a time, filtered by fund,
 * money account or kind; balances now by fund and by money account. Voided rows stay,
 * struck through with their reason, and never count. Only finance.record writes.
 */
export default async function LedgerPage({
    searchParams,
}: PageProps<"/admin/finance/ledger">) {
    const user = await requirePermission("finance.view");
    const t = await getTranslations("Finance.ledger");
    const locale = await getLocale();
    const record = can(user, "finance.record");
    const params = await searchParams;
    const month = monthParam(params.month, todayInVietnam().slice(0, 7));
    const fund = pick(params.fund);
    const account = pick(params.account);
    const kind = LEDGER_KINDS.find((k) => k === pick(params.kind)) ?? "";

    const supabase = await createClient();
    let query = supabase
        .from("finance_transactions")
        .select(TX_COLUMNS)
        .gte("occurred_on", `${month}-01`)
        .lt("occurred_on", `${nextMonth(month)}-01`)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false });
    if (fund) query = query.eq("fund_id", fund);
    if (account) query = query.eq("account_id", account);
    if (kind) query = query.eq("kind", kind);
    const [rowsRes, allRes, choices] = await Promise.all([
        query,
        supabase
            .from("finance_transactions")
            .select("fund_id, account_id, kind, amount")
            .is("voided_at", null),
        ledgerChoices(locale),
    ]);
    if (rowsRes.error) throw rowsRes.error;
    if (allRes.error) throw allRes.error;
    const rows = rowsRes.data ?? [];
    const donors = await donorNames(rows.map((r) => r.donor_person_id));
    const fundById = new Map(choices.funds.map((f) => [f.id, f.name]));
    const accountById = new Map(choices.accounts.map((a) => [a.id, a.name]));
    const categoryById = new Map(choices.categories.map((c) => [c.id, c.name]));
    const all = allRes.data ?? [];
    const byFund = balancesBy(all, (r) => r.fund_id);
    const byAccount = balancesBy(all, (r) => r.account_id);
    const money = (n: number) => formatVnd(n, locale);

    const amountText = (r: (typeof rows)[number]) => {
        const n = signedAmount(r.kind, r.amount);
        return `${n > 0 ? "+" : "−"}${money(Math.abs(n))}`;
    };
    const what = (r: (typeof rows)[number]) =>
        r.description ||
        (r.category_id && categoryById.get(r.category_id)) ||
        t(`kind.${r.kind}`);
    const details = (r: (typeof rows)[number]) =>
        [
            t(`kind.${r.kind}`),
            r.category_id && categoryById.get(r.category_id),
            r.donor_person_id &&
                donors.has(r.donor_person_id) &&
                t("donor", { name: donors.get(r.donor_person_id)! }),
        ]
            .filter(Boolean)
            .join(" · ");
    const voided = (r: (typeof rows)[number]) =>
        r.voided_at && (
            <StatusBadge
                domain="financeItem"
                status="voided"
                label={t("voided")}
            />
        );

    const balanceList = (
        title: string,
        items: { id: string; name: string; archived: boolean }[],
        sums: Map<string, number>,
    ) => (
        <section className="border-line bg-surface shadow-card rounded-card border p-4">
            <h2 className="font-heading text-heading mb-2 text-lg font-semibold">
                {title}
            </h2>
            <dl className="divide-line flex flex-col divide-y text-sm">
                {items
                    .filter((i) => !i.archived || (sums.get(i.id) ?? 0) !== 0)
                    .map((i) => (
                        <div
                            key={i.id}
                            className="flex justify-between gap-3 py-2"
                        >
                            <dt className="min-w-0 break-words">{i.name}</dt>
                            <dd className="tabular font-semibold whitespace-nowrap">
                                {money(sums.get(i.id) ?? 0)}
                            </dd>
                        </div>
                    ))}
            </dl>
        </section>
    );

    const select = (
        name: string,
        label: string,
        value: string,
        options: { value: string; label: string }[],
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={`filter-${name}`} className="text-sm font-medium">
                {label}
            </label>
            <select
                id={`filter-${name}`}
                name={name}
                defaultValue={value}
                className={cn(NATIVE_FIELD, "h-10")}
            >
                <option value="">{t("filters.all")}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </div>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    record && (
                        <>
                            <Button
                                asChild
                                variant="outline"
                                className="h-10 px-4"
                            >
                                <Link href="/admin/finance/ledger/transfer">
                                    <ArrowLeftRight aria-hidden />
                                    {t("transfer")}
                                </Link>
                            </Button>
                            <Button asChild className="h-10 px-4">
                                <Link href="/admin/finance/ledger/new">
                                    <Plus aria-hidden />
                                    {t("add")}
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

            <div className="grid gap-4 md:grid-cols-2">
                {balanceList(t("balances.funds"), choices.funds, byFund)}
                {balanceList(
                    t("balances.accounts"),
                    choices.accounts,
                    byAccount,
                )}
            </div>

            <form
                role="search"
                aria-label={t("filters.label")}
                className="border-line bg-surface rounded-card grid grid-cols-1 gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
            >
                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor="filter-month"
                        className="text-sm font-medium"
                    >
                        {t("filters.month")}
                    </label>
                    <input
                        id="filter-month"
                        type="month"
                        name="month"
                        defaultValue={month}
                        className={cn(NATIVE_FIELD, "h-10")}
                    />
                </div>
                {select(
                    "fund",
                    t("filters.fund"),
                    fund,
                    choices.funds.map((f) => ({ value: f.id, label: f.name })),
                )}
                {select(
                    "account",
                    t("filters.account"),
                    account,
                    choices.accounts.map((a) => ({
                        value: a.id,
                        label: a.name,
                    })),
                )}
                {select(
                    "kind",
                    t("filters.kind"),
                    kind,
                    LEDGER_KINDS.map((k) => ({
                        value: k,
                        label: t(`kind.${k}`),
                    })),
                )}
                <Button type="submit" variant="outline" className="h-10 px-4">
                    {t("filters.apply")}
                </Button>
            </form>

            <DataTableCard
                headingId="ledger-rows"
                title={t("rows", { month: formatMonth(`${month}-01`, locale) })}
                count={rows.length}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={BookOpenText}
                            headingLevel="h3"
                            title={t("empty")}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.date")}</TableHead>
                                <TableHead>{t("columns.what")}</TableHead>
                                <TableHead>{t("columns.fund")}</TableHead>
                                <TableHead>{t("columns.account")}</TableHead>
                                <TableHead className="text-right">
                                    {t("columns.amount")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow
                                    key={r.id}
                                    data-tx={r.id}
                                    className={cn(
                                        r.voided_at && "text-ink-muted",
                                    )}
                                >
                                    <TableCell className="tabular whitespace-nowrap">
                                        {formatDay(r.occurred_on, locale)}
                                    </TableCell>
                                    <TableCell>
                                        <Link
                                            href={`/admin/finance/ledger/${r.id}`}
                                            className={cn(
                                                "text-ink font-medium underline-offset-4 hover:underline",
                                                r.voided_at && "line-through",
                                            )}
                                        >
                                            {what(r)}
                                        </Link>
                                        <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
                                            {details(r)}
                                            {voided(r)}
                                        </p>
                                    </TableCell>
                                    <TableCell>
                                        {fundById.get(r.fund_id)}
                                    </TableCell>
                                    <TableCell>
                                        {accountById.get(r.account_id)}
                                    </TableCell>
                                    <TableCell
                                        className={cn(
                                            "tabular text-right font-semibold whitespace-nowrap",
                                            r.voided_at && "line-through",
                                        )}
                                    >
                                        {amountText(r)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {rows.map((r) => (
                            <RowCard key={r.id}>
                                <div
                                    className="flex items-start justify-between gap-3"
                                    data-tx={r.id}
                                >
                                    <Link
                                        href={`/admin/finance/ledger/${r.id}`}
                                        className={cn(
                                            "text-ink min-w-0 font-semibold break-words underline-offset-4 hover:underline",
                                            r.voided_at && "line-through",
                                        )}
                                    >
                                        {what(r)}
                                    </Link>
                                    <span
                                        className={cn(
                                            "tabular font-semibold whitespace-nowrap",
                                            r.voided_at &&
                                                "text-ink-muted line-through",
                                        )}
                                    >
                                        {amountText(r)}
                                    </span>
                                </div>
                                <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
                                    {formatDay(r.occurred_on, locale)}
                                    {" · "}
                                    {details(r)}
                                    {voided(r)}
                                </p>
                                <p className="text-muted-foreground text-sm">
                                    {fundById.get(r.fund_id)} ·{" "}
                                    {accountById.get(r.account_id)}
                                </p>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
