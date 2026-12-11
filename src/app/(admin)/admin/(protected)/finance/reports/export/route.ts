import { getLocale, getTranslations } from "next-intl/server";
import writeExcelFile from "write-excel-file/node";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import {
    EXPENSE_COLUMNS,
    REPORT_COLUMNS,
    expensesSheet,
    reportSheet,
    type FileHeader,
} from "@/lib/finance/export";
import { formatMoment } from "@/lib/finance/format";
import { todayInVietnam } from "@/lib/finance/periods";
import { periodKey, reportPeriod } from "@/lib/finance/report";
import { loadExpenses, loadReport } from "../data";
import { periodTitle } from "../labels";

/**
 * The Excel file of a report (006 US9, plan D17): `kind=report` (the report of a month,
 * quarter or year) or `kind=expenses` (every expense of the period), from the same data
 * as the page. finance.view only; never cached. The top of the file names the church,
 * the period, when and by whom it was exported.
 */
export async function GET(request: Request) {
    const check = await checkPermission("finance.view");
    if (!check.ok) return deniedResponse(check.status);
    const user = check.user;

    const url = new URL(request.url);
    const params = Object.fromEntries(url.searchParams);
    const expenses = params.kind === "expenses";
    const period = reportPeriod(params, todayInVietnam());
    const locale = await getLocale();
    const t = await getTranslations("Finance.reports");
    const brand = await getTranslations("Brand");
    const tKind = await getTranslations("Finance.ledger.kind");
    const title = await periodTitle(period);

    const header: FileHeader = {
        church: brand("name"),
        title: expenses
            ? t("file.expensesTitle", { period: title })
            : t("file.reportTitle", { period: title }),
        exportedAt: t("file.exportedAt", {
            time: formatMoment(new Date().toISOString(), locale),
        }),
        exportedBy: t("file.exportedBy", {
            name: user.profile?.full_name ?? "",
        }),
        amountsNote: t("file.amountsNote"),
    };

    let sheet;
    if (expenses) {
        const c = t.raw("expenses.columns") as Record<string, string>;
        sheet = writeExcelFile(
            expensesSheet(await loadExpenses(period, locale), header, {
                date: c.date,
                fund: c.fund,
                category: c.category,
                account: c.account,
                description: c.description,
                amount: c.amount,
                total: t("expenses.total"),
                noCategory: t("categories.none"),
                none: t("expenses.empty"),
            }),
            { sheet: t("file.expensesSheet"), columns: EXPENSE_COLUMNS },
        );
    } else {
        const f = t.raw("funds.columns") as Record<string, string>;
        const v = t.raw("voided.columns") as Record<string, string>;
        const monthName = (month: string) =>
            new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
            }).format(new Date(`${month}T00:00:00Z`));
        sheet = writeExcelFile(
            reportSheet(await loadReport(period, locale), header, {
                funds: t("funds.title"),
                fund: f.fund,
                opening: f.opening,
                openingEntries: f.openingEntries,
                income: f.income,
                expense: f.expense,
                transferIn: f.transferIn,
                transferOut: f.transferOut,
                closing: f.closing,
                total: t("funds.total"),
                incomeByCategory: t("categories.incomeTitle"),
                expenseByCategory: t("categories.expenseTitle"),
                category: t("categories.category"),
                amount: t("categories.amount"),
                noCategory: t("categories.none"),
                byMonth: t("months.title"),
                month: t("months.month"),
                voided: t("voided.title"),
                date: v.date,
                kind: v.kind,
                description: v.description,
                reason: v.reason,
                none: t("categories.empty"),
                archived: (name) => t("funds.archived", { name }),
                monthName,
                kindName: (kind) => tKind(kind),
            }),
            { sheet: t("file.reportSheet"), columns: REPORT_COLUMNS },
        );
    }
    const buffer = await sheet.toBuffer();

    // A readable name in the reader's language, with an ASCII fallback (spike S3).
    const key = periodKey(period);
    const name = `${expenses ? t("file.expensesName", { key }) : t("file.reportName", { key })}.xlsx`;
    const ascii = name
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .replace(/[^A-Za-z0-9.-]+/g, "-");
    return new Response(new Uint8Array(buffer), {
        headers: {
            "Content-Type":
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
