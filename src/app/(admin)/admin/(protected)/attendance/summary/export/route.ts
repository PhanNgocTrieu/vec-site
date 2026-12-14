import { getLocale, getTranslations } from "next-intl/server";
import writeExcelFile from "write-excel-file/node";
import { canSeeAttendance } from "@/lib/attendance/access";
import { vietnamToday } from "@/lib/attendance/dates";
import { SUMMARY_COLUMNS, summarySheet } from "@/lib/attendance/export";
import { yearChoices } from "@/lib/attendance/summary";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { formatMoment } from "@/lib/finance/format";
import { createClient } from "@/lib/supabase/server";
import { MEETING_KINDS } from "@/lib/validation/attendance";
import { loadSummary, summaryParams } from "../data";

/**
 * The Excel file of the yearly totals (005 US5), from the same rows as the page and with
 * the same check (canSeeAttendance; the database scopes the rows). Never cached.
 */
export async function GET(request: Request) {
    const check = await checkPermission("admin.access");
    if (!check.ok) return deniedResponse(check.status);
    const user = check.user;
    if (!(await canSeeAttendance(user))) return deniedResponse(403);

    const supabase = await createClient();
    const { data: settings, error } = await supabase
        .from("attendance_settings")
        .select("start_date")
        .single();
    if (error) throw error;
    const today = vietnamToday();
    const thisYear = Number(today.slice(0, 4));
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const { year, kind } = summaryParams(
        params,
        yearChoices(today, settings.start_date),
        thisYear,
        MEETING_KINDS,
    );

    const locale = await getLocale();
    const t = await getTranslations("Attendance.summary");
    const tk = await getTranslations("Attendance.kinds");
    const brand = await getTranslations("Brand");
    const { rows, totals } = await loadSummary(year, kind, locale);
    const c = t.raw("columns") as Record<string, string>;
    const sheet = writeExcelFile(
        summarySheet(
            rows,
            {
                church: brand("name"),
                title: t("listTitle", { kind: tk(kind), year }),
                exportedAt: t("file.exportedAt", {
                    time: formatMoment(new Date().toISOString(), locale),
                }),
                exportedBy: t("file.exportedBy", {
                    name: user.profile?.full_name ?? "",
                }),
            },
            {
                name: c.name,
                groups: c.groups,
                present: c.present,
                absent: c.absent,
                none: t("empty"),
                services: t("services"),
                headCount: t("headCount"),
                newcomers: t("newcomers"),
            },
            totals,
        ),
        { sheet: t("file.sheet"), columns: SUMMARY_COLUMNS },
    );
    const buffer = await sheet.toBuffer();

    const name = `${t("file.name", { kind: tk(kind), year })}.xlsx`;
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
