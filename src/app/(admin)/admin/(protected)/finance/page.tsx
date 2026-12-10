import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
    ChevronLeft,
    ChevronRight,
    PiggyBank,
    TrendingDown,
    TrendingUp,
    Wallet,
} from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/permissions";
import { formatVnd, formatVndNumber } from "@/lib/finance/money";
import { todayInVietnam, yearParam } from "@/lib/finance/periods";
import { summarize } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.overview");
    return { title: t("title") };
}

/**
 * Finance overview (006 US9, plan D6): totals by fund, month and quarter for every admin
 * user (finance.summary), read only through finance_summary(). No entries, donors or
 * receipts here.
 */
export default async function FinanceOverviewPage({
    searchParams,
}: PageProps<"/admin/finance">) {
    await requirePermission("finance.summary");
    const t = await getTranslations("Finance.overview");
    const locale = await getLocale();
    const params = await searchParams;

    const today = todayInVietnam();
    const thisYear = Number(today.slice(0, 4));
    const year = Math.min(yearParam(params.year, thisYear), thisYear);
    const lastMonth =
        year === thisYear ? `${today.slice(0, 7)}-01` : `${year}-12-01`;

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("finance_summary", {
        p_year: year,
    });
    if (error) throw error;

    const fundParam = Array.isArray(params.fund) ? params.fund[0] : params.fund;
    const fundId = data.some((r) => r.fund_id === fundParam)
        ? fundParam
        : undefined;
    const s = summarize(data, lastMonth, locale, fundId);

    const money = (n: number) => formatVnd(n, locale);
    const number = (n: number) => formatVndNumber(n, locale);
    const monthName = (month: string) =>
        new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
            month: "long",
            timeZone: "UTC",
        }).format(new Date(`${month}T00:00:00Z`));
    const href = (y: number, fund?: string) =>
        `/admin/finance?year=${y}${fund ? `&fund=${fund}` : ""}`;
    const balanceNote =
        year === thisYear
            ? t("balanceToday", {
                  date: new Intl.DateTimeFormat(
                      locale === "vi" ? "vi-VN" : "en-GB",
                      { dateStyle: "long", timeZone: "UTC" },
                  ).format(new Date(`${today}T00:00:00Z`)),
              })
            : t("balanceNote", { month: `${monthName(lastMonth)} ${year}` });

    const yearNav = (
        <nav aria-label={t("yearNav")} className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon">
                <Link
                    href={href(year - 1, fundId)}
                    aria-label={t("previousYear")}
                >
                    <ChevronLeft aria-hidden />
                </Link>
            </Button>
            <span className="tabular text-ink min-w-16 text-center font-semibold">
                {year}
            </span>
            {year < thisYear ? (
                <Button asChild variant="outline" size="icon">
                    <Link
                        href={href(year + 1, fundId)}
                        aria-label={t("nextYear")}
                    >
                        <ChevronRight aria-hidden />
                    </Link>
                </Button>
            ) : (
                <Button
                    variant="outline"
                    size="icon"
                    disabled
                    aria-label={t("nextYear")}
                >
                    <ChevronRight aria-hidden />
                </Button>
            )}
        </nav>
    );

    if (s.funds.length === 0) {
        return (
            <div className="flex flex-col gap-6">
                <PageHeader
                    title={t("title")}
                    description={t("intro")}
                    actions={yearNav}
                />
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        icon={PiggyBank}
                        title={t("emptyTitle")}
                        body={t("emptyBody")}
                    />
                </div>
            </div>
        );
    }

    const fundFilter = (
        <ul className="flex flex-wrap gap-2" aria-label={t("fundFilter")}>
            {[{ id: undefined, name: t("allFunds") }, ...s.funds].map((f) => {
                const current = f.id === fundId;
                return (
                    <li key={f.id ?? "all"}>
                        <Link
                            href={href(year, f.id)}
                            aria-current={current ? "true" : undefined}
                            className={cn(
                                "inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-medium",
                                current
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "border-line text-ink hover:bg-muted",
                            )}
                        >
                            {f.name}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={yearNav}
            />

            <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                    icon={Wallet}
                    label={t("totalBalance")}
                    value={money(s.total.balance)}
                    note={balanceNote}
                />
                <StatCard
                    icon={TrendingUp}
                    label={t("income", { year })}
                    value={money(s.total.income)}
                />
                <StatCard
                    icon={TrendingDown}
                    label={t("expense", { year })}
                    value={money(s.total.expense)}
                />
            </div>

            <DataTableCard
                headingId="finance-funds"
                title={t("fundsTitle")}
                count={s.funds.length}
                table={
                    <Table>
                        <caption className="sr-only">
                            {t("fundsCaption")}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.fund")}</TableHead>
                                <TableHead className="text-right">
                                    {t("columns.income")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("columns.expense")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("columns.balance")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {s.funds.map((f) => (
                                <TableRow key={f.id} data-fund={f.id}>
                                    <TableCell className="font-medium">
                                        {f.name}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(f.income)}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(f.expense)}
                                    </TableCell>
                                    <TableCell className="tabular text-right font-semibold">
                                        {number(f.balance)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {s.funds.map((f) => (
                            <RowCard key={f.id}>
                                <p className="text-ink font-semibold">
                                    {f.name}
                                </p>
                                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                                    <dt className="text-ink-muted">
                                        {t("columns.income")}
                                    </dt>
                                    <dd className="tabular text-right">
                                        {money(f.income)}
                                    </dd>
                                    <dt className="text-ink-muted">
                                        {t("columns.expense")}
                                    </dt>
                                    <dd className="tabular text-right">
                                        {money(f.expense)}
                                    </dd>
                                    <dt className="text-ink-muted">
                                        {t("columns.balance")}
                                    </dt>
                                    <dd className="tabular text-right font-semibold">
                                        {money(f.balance)}
                                    </dd>
                                </dl>
                            </RowCard>
                        ))}
                    </RowCards>
                }
                footer={
                    <p className="text-ink-muted text-sm">{t("amountsNote")}</p>
                }
            />

            <DataTableCard
                headingId="finance-months"
                title={t("monthsTitle")}
                tools={fundFilter}
                table={
                    <Table>
                        <caption className="sr-only">
                            {t("monthsCaption")}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.period")}</TableHead>
                                <TableHead className="text-right">
                                    {t("columns.income")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("columns.expense")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("columns.balanceEnd")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {s.quarters.flatMap((q) => [
                                ...q.months.map((m) => (
                                    <TableRow key={m.month}>
                                        <TableCell>
                                            {monthName(m.month)}
                                        </TableCell>
                                        <TableCell className="tabular text-right">
                                            {number(m.income)}
                                        </TableCell>
                                        <TableCell className="tabular text-right">
                                            {number(m.expense)}
                                        </TableCell>
                                        <TableCell className="tabular text-right">
                                            {number(m.balance)}
                                        </TableCell>
                                    </TableRow>
                                )),
                                <TableRow
                                    key={`q${q.quarter}`}
                                    className="bg-muted/60 font-semibold"
                                >
                                    <TableCell>
                                        {t("quarter", { quarter: q.quarter })}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(q.income)}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(q.expense)}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(q.balance)}
                                    </TableCell>
                                </TableRow>,
                            ])}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {s.quarters.map((q) => (
                            <RowCard key={q.quarter}>
                                <p className="text-ink font-semibold">
                                    {t("quarter", { quarter: q.quarter })}
                                </p>
                                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                                    <dt className="text-ink-muted">
                                        {t("columns.income")}
                                    </dt>
                                    <dd className="tabular text-right">
                                        {money(q.income)}
                                    </dd>
                                    <dt className="text-ink-muted">
                                        {t("columns.expense")}
                                    </dt>
                                    <dd className="tabular text-right">
                                        {money(q.expense)}
                                    </dd>
                                    <dt className="text-ink-muted">
                                        {t("columns.balanceEnd")}
                                    </dt>
                                    <dd className="tabular text-right font-semibold">
                                        {money(q.balance)}
                                    </dd>
                                </dl>
                            </RowCard>
                        ))}
                    </RowCards>
                }
                footer={
                    <p className="text-ink-muted text-sm">{t("summaryOnly")}</p>
                }
            />
        </div>
    );
}
