import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { formatMonth } from "@/lib/finance/format";
import { periodRange, type ReportPeriod } from "@/lib/finance/report";

/** The name of a period in the reader's language: "December 2026", "Quý 4 năm 2026". */
export async function periodTitle(p: ReportPeriod): Promise<string> {
    const t = await getTranslations("Finance.reports.period");
    const locale = await getLocale();
    if (p.kind === "month")
        return t("month", { month: formatMonth(periodRange(p).from, locale) });
    if (p.kind === "quarter")
        return t("quarter", { quarter: p.quarter, year: p.year });
    return t("year", { year: p.year });
}
