import Link from "next/link";
import { NativeSelect } from "@/components/ui/native-select";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpenText, Plus, Wallet } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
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
import { can, type ActiveUser } from "@/lib/auth/permissions";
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
import { TX_COLUMNS, donorNames, ledgerChoices } from "./entries/data";

const pick = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : "";

/**
 * One fund's page (the finance overview with `?fund=`): its balance now, the balance in
 * each money account, and the money in and out of this fund only, a month at a time,
 * filtered by money account or kind. Nothing from other funds is mixed in. Voided rows
 * stay, struck through with their reason, and never count. Only finance.record writes.
 */
export async function FundDetail({
    user,
    fundId,
    params,
}: {
    user: ActiveUser;
    fundId: string;
    params: Record<string, string | string[] | undefined>;
}) {
    const t = await getTranslations("Finance.ledger");
    const tOverview = await getTranslations("Finance.overview");
    const locale = await getLocale();
    const record = can(user, "finance.record");
    const month = monthParam(params.month, todayInVietnam().slice(0, 7));
    const account = pick(params.account);
    const kind = LEDGER_KINDS.find((k) => k === pick(params.kind)) ?? "";

    const supabase = await createClient();
    const [monthRes, allRes, choices] = await Promise.all([
        supabase
            .from("finance_transactions")
            .select(TX_COLUMNS)
            .eq("fund_id", fundId)
            .gte("occurred_on", `${month}-01`)
            .lt("occurred_on", `${nextMonth(month)}-01`)
            .order("occurred_on", { ascending: false })
            .order("created_at", { ascending: false }),
        supabase
            .from("finance_transactions")
            .select("account_id, kind, amount")
            .eq("fund_id", fundId)
            .is("voided_at", null),
        ledgerChoices(locale),
    ]);
    if (monthRes.error) throw monthRes.error;
    if (allRes.error) throw allRes.error;
    const fund = choices.funds.find((f) => f.id === fundId)!;
    const monthRows = monthRes.data ?? [];
    const rows = monthRows.filter(
        (r) =>
            (!account || r.account_id === account) &&
            (!kind || r.kind === kind),
    );
    const donors = await donorNames(rows.map((r) => r.donor_person_id));
    const accountById = new Map(choices.accounts.map((a) => [a.id, a.name]));
    const categoryById = new Map(choices.categories.map((c) => [c.id, c.name]));
    const all = allRes.data ?? [];
    const balance = all.reduce((s, r) => s + signedAmount(r.kind, r.amount), 0);
    const byAccount = balancesBy(all, (r) => r.account_id);
    const counted = monthRows.filter((r) => !r.voided_at);
    const monthIncome = counted
        .filter((r) => r.kind === "income")
        .reduce((s, r) => s + r.amount, 0);
    const monthExpense = counted
        .filter((r) => r.kind === "expense")
        .reduce((s, r) => s + r.amount, 0);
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
            <NativeSelect
                id={`filter-${name}`}
                name={name}
                defaultValue={value}
            >
                <option value="">{t("filters.all")}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </NativeSelect>
        </div>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={fund.name}
                description={t("fundIntro")}
                crumbs={[{ label: tOverview("title"), href: "/admin/finance" }]}
                actions={
                    record && (
                        <Button asChild className="h-10 px-4">
                            <Link
                                href={`/admin/finance/entries/new?fund=${fundId}`}
                            >
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />

            <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                    icon={Wallet}
                    label={t("fundBalance")}
                    value={money(balance)}
                />
                <section className="border-line bg-surface rounded-card border p-4 md:col-span-2">
                    <h2 className="font-heading text-heading mb-2 text-lg font-semibold">
                        {t("balances.accounts")}
                    </h2>
                    <dl className="divide-line flex flex-col divide-y text-sm">
                        {choices.accounts
                            .filter(
                                (a) =>
                                    !a.archived ||
                                    (byAccount.get(a.id) ?? 0) !== 0,
                            )
                            .map((a) => (
                                <div
                                    key={a.id}
                                    className="flex justify-between gap-3 py-2"
                                >
                                    <dt className="min-w-0 break-words">
                                        {a.name}
                                    </dt>
                                    <dd className="tabular font-semibold whitespace-nowrap">
                                        {money(byAccount.get(a.id) ?? 0)}
                                    </dd>
                                </div>
                            ))}
                    </dl>
                </section>
            </div>

            <form
                role="search"
                aria-label={t("filters.label")}
                className="border-line bg-surface rounded-card grid grid-cols-1 gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
            >
                <input type="hidden" name="fund" value={fundId} />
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
                headingId="fund-rows"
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
                                            href={`/admin/finance/entries/${r.id}`}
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
                                        href={`/admin/finance/entries/${r.id}`}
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
                                    {accountById.get(r.account_id)}
                                </p>
                            </RowCard>
                        ))}
                    </RowCards>
                }
                footer={
                    <p
                        className="text-ink-muted text-sm"
                        data-testid="month-totals"
                    >
                        {t("monthTotals", {
                            income: money(monthIncome),
                            expense: money(monthExpense),
                        })}
                    </p>
                }
            />
        </div>
    );
}
