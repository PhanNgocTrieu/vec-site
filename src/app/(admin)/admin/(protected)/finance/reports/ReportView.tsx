import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { formatDay } from "@/lib/finance/format";
import { formatVnd, formatVndNumber } from "@/lib/finance/money";
import { barHeights, type Report } from "@/lib/finance/report";
import { FundChart } from "@/components/admin/FundChart";
import { cn } from "@/lib/utils";

type SectionProps = {
    id: string;
    title: string;
    count?: number;
    tools?: React.ReactNode;
    table: React.ReactNode;
    /** Phone version; without it the table shows at every width. */
    cards?: React.ReactNode;
    footer?: React.ReactNode;
    print: boolean;
};

/**
 * One block of the report: a DataTableCard on the page, a plain titled table on the
 * print page (plan D17), where every width shows the table and nothing is interactive.
 */
function Section({
    id,
    title,
    count,
    tools,
    table,
    cards,
    footer,
    print,
}: SectionProps) {
    if (print) {
        return (
            <section aria-labelledby={id} className="flex flex-col gap-2">
                <h2
                    id={id}
                    className="font-heading text-heading text-lg font-semibold"
                >
                    {title}
                </h2>
                <PrintScroll labelledBy={id}>{table}</PrintScroll>
                {footer}
            </section>
        );
    }
    return (
        <DataTableCard
            headingId={id}
            title={title}
            count={count}
            tools={tools}
            table={cards ? table : undefined}
            cards={cards ?? table}
            footer={footer}
        />
    );
}

/**
 * On the print page, a narrow screen scrolls the table sideways in this box, which the
 * keyboard can reach (axe: scrollable-region-focusable). On paper it does not scroll.
 */
export function PrintScroll({
    labelledBy,
    children,
}: {
    labelledBy: string;
    children: React.ReactNode;
}) {
    return (
        <div
            role="group"
            aria-labelledby={labelledBy}
            tabIndex={0}
            className="focus-visible:ring-ring overflow-x-auto rounded-md focus-visible:ring-2 focus-visible:outline-none print:overflow-visible"
        >
            <div className="w-max min-w-full print:w-auto">{children}</div>
        </div>
    );
}

/** A label and an amount, for the phone cards. */
function Amount({
    label,
    value,
    strong,
}: {
    label: string;
    value: string;
    strong?: boolean;
}) {
    return (
        <>
            <dt className="text-ink-muted">{label}</dt>
            <dd className={cn("tabular text-right", strong && "font-semibold")}>
                {value}
            </dd>
        </>
    );
}

/**
 * The body of a finance report (006 US9), shared by the reports page and its print page:
 * funds, the year chart, months, categories and voided entries. `fundId` narrows the
 * months to one fund; `fundHref` makes the fund chips (page only).
 */
export async function ReportView({
    report,
    kind,
    fundId,
    fundHref,
    print = false,
}: {
    report: Report;
    kind: "month" | "quarter" | "year";
    fundId?: string;
    fundHref?: (fund?: string) => string;
    print?: boolean;
}) {
    const t = await getTranslations("Finance.reports");
    const tKind = await getTranslations("Finance.ledger.kind");
    const locale = await getLocale();
    const number = (n: number) => formatVndNumber(n, locale);
    const money = (n: number) => formatVnd(n, locale);
    const monthName = (month: string) =>
        new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
            month: "long",
            timeZone: "UTC",
        }).format(new Date(`${month}T00:00:00Z`));

    // On screen: opening entries count in the opening balance, so the table fits beside
    // the menu. The Excel file has every column.
    type Line = Report["total"];
    const fundColumns: {
        key: string;
        label: string;
        value: (l: Line) => string;
    }[] = [
        {
            key: "opening",
            label: t("funds.columns.opening"),
            value: (l) => number(l.opening + l.openingEntries),
        },
        {
            key: "income",
            label: t("funds.columns.income"),
            value: (l) => number(l.income),
        },
        {
            key: "expense",
            label: t("funds.columns.expense"),
            value: (l) => number(l.expense),
        },
        {
            key: "closing",
            label: t("funds.columns.closing"),
            value: (l) => number(l.closing),
        },
    ];
    const fundLabel = (f: Report["funds"][number]) =>
        f.archived ? t("funds.archived", { name: f.name }) : f.name;

    const funds = (
        <Section
            id="report-funds"
            title={t("funds.title")}
            count={report.funds.length}
            print={print}
            table={
                <Table>
                    <caption className="sr-only">{t("funds.caption")}</caption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("funds.columns.fund")}</TableHead>
                            {fundColumns.map((c) => (
                                <TableHead key={c.key} className="text-right">
                                    {c.label}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {report.funds.map((f) => (
                            <TableRow key={f.id} data-fund={f.id}>
                                <TableCell className="font-medium">
                                    {fundLabel(f)}
                                </TableCell>
                                {fundColumns.map((c) => (
                                    <TableCell
                                        key={c.key}
                                        className={cn(
                                            "tabular text-right",
                                            c.key === "closing" &&
                                                "font-semibold",
                                        )}
                                    >
                                        {c.value(f)}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                        <TableRow
                            data-fund="total"
                            className="bg-muted/60 font-semibold"
                        >
                            <TableCell>{t("funds.total")}</TableCell>
                            {fundColumns.map((c) => (
                                <TableCell
                                    key={c.key}
                                    className="tabular text-right"
                                >
                                    {c.value(report.total)}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {[
                        ...report.funds.map((f) => ({
                            id: f.id,
                            name: fundLabel(f),
                            line: f as Report["total"],
                        })),
                        {
                            id: "total",
                            name: t("funds.total"),
                            line: report.total,
                        },
                    ].map((f) => (
                        <RowCard key={f.id}>
                            <p className="text-ink font-semibold">{f.name}</p>
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                                {fundColumns.map((c) => (
                                    <Amount
                                        key={c.key}
                                        label={c.label}
                                        value={c.value(f.line)}
                                        strong={c.key === "closing"}
                                    />
                                ))}
                            </dl>
                        </RowCard>
                    ))}
                </RowCards>
            }
        />
    );

    // Months: the quarter and the year. With a fund chosen, that fund's numbers only.
    const monthLine = (m: Report["months"][number]) =>
        fundId
            ? (m.byFund.get(fundId) ?? { income: 0, expense: 0 })
            : { income: m.income, expense: m.expense };
    const monthTotal = report.months.reduce(
        (s, m) => ({
            income: s.income + monthLine(m).income,
            expense: s.expense + monthLine(m).expense,
        }),
        { income: 0, expense: 0 },
    );
    const fundChips = fundHref && !print && report.funds.length > 1 && (
        <ul
            className="flex flex-wrap gap-2"
            aria-label={t("months.fundFilter")}
        >
            {[
                { id: undefined, name: t("months.allFunds") },
                ...report.funds,
            ].map((f) => {
                const current = f.id === fundId;
                return (
                    <li key={f.id ?? "all"}>
                        <Link
                            href={fundHref(f.id)}
                            scroll={false}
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
    const chosenFund = report.funds.find((f) => f.id === fundId);
    const months = kind !== "month" && (
        <Section
            id="report-months"
            title={
                chosenFund
                    ? `${t("months.title")}: ${chosenFund.name}`
                    : t("months.title")
            }
            tools={fundChips}
            print={print}
            table={
                <Table>
                    <caption className="sr-only">{t("months.caption")}</caption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("months.month")}</TableHead>
                            <TableHead className="text-right">
                                {t("months.income")}
                            </TableHead>
                            <TableHead className="text-right">
                                {t("months.expense")}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {report.months.map((m) => (
                            <TableRow key={m.month} data-month={m.month}>
                                <TableCell>{monthName(m.month)}</TableCell>
                                <TableCell className="tabular text-right">
                                    {number(monthLine(m).income)}
                                </TableCell>
                                <TableCell className="tabular text-right">
                                    {number(monthLine(m).expense)}
                                </TableCell>
                            </TableRow>
                        ))}
                        <TableRow className="bg-muted/60 font-semibold">
                            <TableCell>{t("months.total")}</TableCell>
                            <TableCell className="tabular text-right">
                                {number(monthTotal.income)}
                            </TableCell>
                            <TableCell className="tabular text-right">
                                {number(monthTotal.expense)}
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            }
        />
    );

    // The year chart (plan D16): bars in HTML/CSS. The numbers are in the table above it,
    // so the bars are hidden from screen readers.
    const bars = barHeights(
        report.months.map((m) => ({ ...m, ...monthLine(m) })),
    );
    const chart = kind === "year" && (
        <section
            aria-labelledby="report-chart"
            className={cn(
                "flex flex-col gap-3",
                !print &&
                    "border-line bg-surface shadow-card rounded-card border p-4 md:px-6",
            )}
        >
            <h2
                id="report-chart"
                className="font-heading text-heading text-xl font-semibold"
            >
                {t("chart.title")}
            </h2>
            <div className="flex flex-wrap gap-4 text-sm">
                <span className="inline-flex items-center gap-2">
                    <span
                        aria-hidden
                        data-print="color"
                        className="bg-chart-1 size-3 rounded-sm"
                    />
                    {t("chart.income")}
                </span>
                <span className="inline-flex items-center gap-2">
                    <span
                        aria-hidden
                        data-print="color"
                        className="bg-chart-2 size-3 rounded-sm"
                    />
                    {t("chart.expense")}
                </span>
            </div>
            <div aria-hidden className="grid h-40 grid-cols-12 gap-1 sm:gap-2">
                {bars.map((b) => (
                    <div
                        key={b.month}
                        data-bars={b.month}
                        className="flex h-full flex-col justify-end"
                    >
                        <div className="flex h-full items-end justify-center gap-0.5">
                            <div
                                data-print="color"
                                className="bg-chart-1 w-1/2 max-w-4 rounded-t-sm"
                                style={{ height: `${b.income}%` }}
                            />
                            <div
                                data-print="color"
                                className="bg-chart-2 w-1/2 max-w-4 rounded-t-sm"
                                style={{ height: `${b.expense}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
            <div
                aria-hidden
                className="text-ink-muted grid grid-cols-12 gap-1 text-center text-xs sm:gap-2"
            >
                {bars.map((b) => (
                    <span key={b.month}>{Number(b.month.slice(5, 7))}</span>
                ))}
            </div>
            <p className="text-ink-muted text-sm">{t("chart.note")}</p>
        </section>
    );

    // Each fund on its own chart (quarter and year; spec 3.2 "Quỹ": report with charts).
    // Its numbers are in the months table, one fund at a time with the fund chips.
    const byFund = kind !== "month" && report.funds.length > 0 && (
        <section
            aria-labelledby="report-by-fund"
            className={cn(
                "flex flex-col gap-3",
                !print &&
                    "border-line bg-surface shadow-card rounded-card border p-4 md:px-6",
            )}
        >
            <h2
                id="report-by-fund"
                className="font-heading text-heading text-xl font-semibold"
            >
                {t("chart.byFundTitle")}
            </h2>
            <FundChart
                funds={report.funds.map((f) => ({
                    id: f.id,
                    name: fundLabel(f),
                    months: report.months.map((m) => ({
                        month: m.month,
                        income: m.byFund.get(f.id)?.income ?? 0,
                        expense: m.byFund.get(f.id)?.expense ?? 0,
                    })),
                }))}
                monthLabel={(month) =>
                    kind === "year"
                        ? String(Number(month.slice(5, 7)))
                        : monthName(month)
                }
                money={money}
                figures={!print}
            />
        </section>
    );

    // Every fund side by side (all periods, first on the page): income and expense as
    // bars on one scale, the closing balance beside the name. The figures are written next
    // to each bar, so the bars are hidden from screen readers.
    const maxFund = Math.max(
        1,
        ...report.funds.flatMap((f) => [f.income, f.expense]),
    );
    const barWidth = (value: number) =>
        value > 0 ? `max(2px, ${(value / maxFund) * 100}%)` : "0";
    const compare = report.funds.length > 0 && (
        <section
            aria-labelledby="report-compare"
            className={cn(
                "flex flex-col gap-4",
                !print &&
                    "border-line bg-surface shadow-card rounded-card border p-4 md:px-6",
            )}
        >
            <h2
                id="report-compare"
                className="font-heading text-heading text-xl font-semibold"
            >
                {t("chart.compareTitle")}
            </h2>
            <ul aria-hidden className="flex flex-wrap gap-4 text-sm">
                <li className="flex items-center gap-2">
                    <span
                        data-print="color"
                        className="bg-chart-1 size-3 rounded-sm"
                    />
                    {t("chart.income")}
                </li>
                <li className="flex items-center gap-2">
                    <span
                        data-print="color"
                        className="bg-chart-2 size-3 rounded-sm"
                    />
                    {t("chart.expense")}
                </li>
            </ul>
            <ul className="flex flex-col gap-5">
                {report.funds.map((f) => (
                    <li
                        key={f.id}
                        data-fund-bars={f.id}
                        className="flex break-inside-avoid flex-col gap-2"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                            <span className="text-ink font-medium">
                                {fundLabel(f)}
                            </span>
                            <span className="text-ink-muted tabular text-sm">
                                {t("chart.closing", {
                                    amount: money(f.closing),
                                })}
                            </span>
                        </div>
                        {(
                            [
                                ["income", f.income, "bg-chart-1"],
                                ["expense", f.expense, "bg-chart-2"],
                            ] as const
                        ).map(([key, value, colour]) => (
                            <div
                                key={key}
                                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                            >
                                <div
                                    aria-hidden
                                    className="bg-muted h-3 overflow-hidden rounded-sm"
                                >
                                    <div
                                        data-print="color"
                                        className={cn(
                                            "h-full rounded-sm",
                                            colour,
                                        )}
                                        style={{ width: barWidth(value) }}
                                    />
                                </div>
                                <span className="tabular min-w-36 text-right text-sm">
                                    {t(`chart.${key}`)}: {money(value)}
                                </span>
                            </div>
                        ))}
                    </li>
                ))}
            </ul>
        </section>
    );

    const categoryTable = (
        direction: "income" | "expense",
        lines: Report["income"],
    ) => (
        <Section
            id={`report-${direction}`}
            title={t(`categories.${direction}Title`)}
            print={print}
            table={
                lines.length === 0 ? (
                    <p className="text-ink-muted px-4 pb-4 text-sm md:px-6">
                        {t("categories.empty")}
                    </p>
                ) : (
                    <Table>
                        <caption className="sr-only">
                            {t(`categories.${direction}Caption`)}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>
                                    {t("categories.category")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("categories.amount")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {lines.map((c) => (
                                <TableRow key={c.id ?? "none"}>
                                    <TableCell>
                                        {c.name ?? t("categories.none")}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {number(c.total)}
                                    </TableCell>
                                </TableRow>
                            ))}
                            <TableRow className="bg-muted/60 font-semibold">
                                <TableCell>{t("categories.total")}</TableCell>
                                <TableCell className="tabular text-right">
                                    {number(
                                        lines.reduce((s, c) => s + c.total, 0),
                                    )}
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                )
            }
        />
    );

    const voidedColumns = t.raw("voided.columns") as Record<string, string>;
    const voided = (
        <Section
            id="report-voided"
            title={t("voided.title")}
            count={report.voided.length}
            print={print}
            table={
                report.voided.length === 0 ? (
                    <p className="text-ink-muted px-4 pb-4 text-sm md:px-6">
                        {t("voided.empty")}
                    </p>
                ) : (
                    <Table>
                        <caption className="sr-only">
                            {t("voided.caption")}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{voidedColumns.date}</TableHead>
                                <TableHead>{voidedColumns.fund}</TableHead>
                                <TableHead>{voidedColumns.kind}</TableHead>
                                <TableHead className="text-right">
                                    {voidedColumns.amount}
                                </TableHead>
                                <TableHead>
                                    {voidedColumns.description}
                                </TableHead>
                                <TableHead>{voidedColumns.reason}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {report.voided.map((v) => (
                                <TableRow key={v.id} data-voided={v.id}>
                                    <TableCell className="whitespace-nowrap">
                                        {formatDay(v.occurred_on, locale)}
                                    </TableCell>
                                    <TableCell>{v.fundName}</TableCell>
                                    <TableCell>{tKind(v.kind)}</TableCell>
                                    <TableCell className="tabular text-right line-through">
                                        {number(v.amount)}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {v.description}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {v.void_reason}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )
            }
            cards={
                report.voided.length === 0 ? (
                    <p className="text-ink-muted px-4 pb-4 text-sm">
                        {t("voided.empty")}
                    </p>
                ) : (
                    <RowCards>
                        {report.voided.map((v) => (
                            <RowCard key={v.id}>
                                <p className="text-ink flex flex-wrap justify-between gap-2 font-semibold">
                                    <span>
                                        {formatDay(v.occurred_on, locale)} ·{" "}
                                        {v.fundName}
                                    </span>
                                    <span className="tabular line-through">
                                        {money(v.amount)}
                                    </span>
                                </p>
                                <p className="text-sm">
                                    {tKind(v.kind)}
                                    {v.description && `: ${v.description}`}
                                </p>
                                <p className="text-ink-muted text-sm">
                                    {voidedColumns.reason}: {v.void_reason}
                                </p>
                            </RowCard>
                        ))}
                    </RowCards>
                )
            }
            footer={
                print ? undefined : (
                    <p className="text-ink-muted text-sm">
                        {t("voided.intro")}
                    </p>
                )
            }
        />
    );

    return (
        <div className="flex flex-col gap-6">
            {compare}
            {chart}
            {byFund}
            {funds}
            {months}
            <div className="grid gap-6 lg:grid-cols-2">
                {categoryTable("income", report.income)}
                {categoryTable("expense", report.expense)}
            </div>
            {voided}
        </div>
    );
}
