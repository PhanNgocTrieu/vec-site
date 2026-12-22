import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { PrintButton } from "@/components/admin/PrintButton";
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
import { formatDay, formatMoment } from "@/lib/finance/format";
import { formatVndNumber } from "@/lib/finance/money";
import { todayInVietnam } from "@/lib/finance/periods";
import { periodQuery, reportPeriod } from "@/lib/finance/report";
import { loadExpenses, loadReport } from "../data";
import { periodTitle } from "../labels";
import { PrintScroll, ReportView } from "../ReportView";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.reports");
    return { title: t("title") };
}

/**
 * The print page of a report: the browser's "Save as PDF" makes the
 * PDF file. The admin menu, header and buttons are hidden when printing. The
 * top says the church, the period, when and by whom it was made. `kind=expenses` lists
 * every expense of the period instead (the quarterly file for the church).
 */
export default async function ReportPrintPage({
    searchParams,
}: PageProps<"/admin/finance/reports/print">) {
    const user = await requirePermission("finance.view");
    const t = await getTranslations("Finance.reports");
    const brand = await getTranslations("Brand");
    const locale = await getLocale();
    const params = await searchParams;
    const period = reportPeriod(params, todayInVietnam());
    const expenses = params.kind === "expenses";
    const title = await periodTitle(period);

    const header = (
        <header className="flex flex-col gap-1">
            <p className="text-ink-muted text-sm font-semibold tracking-wide uppercase">
                {brand("name")}
            </p>
            <h1
                id="print-title"
                className="font-heading text-heading text-2xl font-semibold"
            >
                {expenses
                    ? t("file.expensesTitle", { period: title })
                    : t("file.reportTitle", { period: title })}
            </h1>
            <p className="text-ink-muted text-sm">
                {t("file.exportedAt", {
                    time: formatMoment(new Date().toISOString(), locale),
                })}
                {" · "}
                {t("file.exportedBy", { name: user.profile.full_name })}
            </p>
            <p className="text-ink-muted text-sm">{t("file.amountsNote")}</p>
        </header>
    );

    const toolbar = (
        <div
            data-print="hide"
            className="flex flex-wrap items-center justify-between gap-3"
        >
            <Button asChild variant="outline" className="h-10 px-4">
                <Link href={`/admin/finance/reports?${periodQuery(period)}`}>
                    <ChevronLeft aria-hidden />
                    {t("print.back")}
                </Link>
            </Button>
            <div className="flex flex-wrap items-center gap-3">
                <p className="text-ink-muted text-sm">{t("print.hint")}</p>
                <PrintButton label={t("print.print")} />
            </div>
        </div>
    );

    if (expenses) {
        const lines = await loadExpenses(period, locale);
        const c = t.raw("expenses.columns") as Record<string, string>;
        return (
            <div className="flex flex-col gap-6">
                {toolbar}
                {header}
                {lines.length === 0 ? (
                    <p className="text-ink-muted">{t("expenses.empty")}</p>
                ) : (
                    <PrintScroll labelledBy="print-title">
                        <Table>
                            <caption className="sr-only">
                                {t("expenses.caption")}
                            </caption>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{c.date}</TableHead>
                                    <TableHead>{c.fund}</TableHead>
                                    <TableHead>{c.category}</TableHead>
                                    <TableHead>{c.account}</TableHead>
                                    <TableHead>{c.description}</TableHead>
                                    <TableHead className="text-right">
                                        {c.amount}
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map((e, i) => (
                                    <TableRow key={i} data-expense>
                                        <TableCell className="whitespace-nowrap">
                                            {formatDay(e.date, locale)}
                                        </TableCell>
                                        <TableCell>{e.fund}</TableCell>
                                        <TableCell>
                                            {e.category ?? t("categories.none")}
                                        </TableCell>
                                        <TableCell>{e.account}</TableCell>
                                        <TableCell className="whitespace-normal">
                                            {e.description}
                                        </TableCell>
                                        <TableCell className="tabular text-right">
                                            {formatVndNumber(e.amount, locale)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                                <TableRow className="bg-muted/60 font-semibold">
                                    <TableCell colSpan={5}>
                                        {t("expenses.total")}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {formatVndNumber(
                                            lines.reduce(
                                                (s, e) => s + e.amount,
                                                0,
                                            ),
                                            locale,
                                        )}
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </PrintScroll>
                )}
            </div>
        );
    }

    const report = await loadReport(period, locale);
    return (
        <div className="flex flex-col gap-6">
            {toolbar}
            {header}
            <ReportView report={report} kind={period.kind} print />
        </div>
    );
}
