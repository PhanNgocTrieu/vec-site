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
import { FundDetail } from "./FundDetail";
import { ledgerChoices } from "./entries/data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.overview");
    return { title: t("title") };
}

/**
 * Finance overview (finance.view): the funds with their balances, read through
 * finance_summary(). Picking a fund (`?fund=`) turns the page into that fund's money in
 * and out (FundDetail); there is no view that mixes the funds.
 */
export default async function FinanceOverviewPage({
    searchParams,
}: PageProps<"/admin/finance">) {
    const user = await requirePermission("finance.view");
    const t = await getTranslations("Finance.overview");
    const locale = await getLocale();
    const params = await searchParams;

    const fundParam = Array.isArray(params.fund) ? params.fund[0] : params.fund;
    if (fundParam) {
        const { funds } = await ledgerChoices(locale);
        if (funds.some((f) => f.id === fundParam)) {
            return (
                <FundDetail user={user} fundId={fundParam} params={params} />
            );
        }
    }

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

    const s = summarize(data, lastMonth, locale);

    const money = (n: number) => formatVnd(n, locale);
    const number = (n: number) => formatVndNumber(n, locale);
    const monthName = (month: string) =>
        new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
            month: "long",
            timeZone: "UTC",
        }).format(new Date(`${month}T00:00:00Z`));
    const href = (y: number) => `/admin/finance?year=${y}`;
    const fundHref = (id: string) => `/admin/finance?fund=${id}`;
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
                <Link href={href(year - 1)} aria-label={t("previousYear")}>
                    <ChevronLeft aria-hidden />
                </Link>
            </Button>
            <span className="tabular text-ink min-w-16 text-center font-semibold">
                {year}
            </span>
            {year < thisYear ? (
                <Button asChild variant="outline" size="icon">
                    <Link href={href(year + 1)} aria-label={t("nextYear")}>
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
                                        <Link
                                            href={fundHref(f.id)}
                                            className="underline-offset-4 hover:underline"
                                        >
                                            {f.name}
                                        </Link>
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
                                    <Link
                                        href={fundHref(f.id)}
                                        className="underline-offset-4 hover:underline"
                                    >
                                        {f.name}
                                    </Link>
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
        </div>
    );
}
