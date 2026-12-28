import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatMoment } from "@/lib/finance/format";
import { todayInVietnam, yearParam } from "@/lib/finance/periods";
import { createClient } from "@/lib/supabase/server";
import { fileSize } from "../documents/data";
import { deleteReport } from "./actions";
import { ReportDialog } from "./ReportDialog";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.reports");
    return { title: t("title") };
}

/**
 * Management → Finance (spec 3.2, decision 76): the finance reports of a year as uploaded
 * files, month by month, newest first. Months with no file are shown too, so a missing
 * report is easy to see. finance.view reads and downloads; finance.manage uploads, edits
 * and deletes.
 */
export default async function FinancePage({
    searchParams,
}: PageProps<"/admin/finance">) {
    const user = await requirePermission("finance.view");
    const canManage = can(user, "finance.manage");
    const t = await getTranslations("Finance.reports");
    const locale = await getLocale();
    const today = todayInVietnam();
    const thisYear = Number(today.slice(0, 4));
    const thisMonth = Number(today.slice(5, 7));
    const year = yearParam((await searchParams).year, thisYear);

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("finance_reports")
        .select(
            "id, month, title, note, file_name, file_size, created_by, created_at",
        )
        .gte("month", `${year}-01-01`)
        .lte("month", `${year}-12-01`)
        .order("created_at");
    if (error) throw error;

    const uploaders = [
        ...new Set(data.flatMap((r) => (r.created_by ? [r.created_by] : []))),
    ];
    const names = new Map<string, string>();
    if (uploaders.length > 0) {
        const people = await supabase.rpc("finance_actor_names", {
            p_ids: uploaders,
        });
        if (people.error) throw people.error;
        for (const p of people.data) names.set(p.id, p.full_name);
    }

    const monthNames = Array.from({ length: 12 }, (_, i) =>
        new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
            month: "long",
            timeZone: "UTC",
        }).format(new Date(Date.UTC(year, i, 1))),
    );
    // Months still to come are listed only when they already hold a file.
    const months = Array.from({ length: 12 }, (_, i) => 12 - i)
        .map((month) => ({
            month,
            reports: data.filter((r) => Number(r.month.slice(5, 7)) === month),
        }))
        .filter(
            ({ month, reports }) =>
                reports.length > 0 ||
                year < thisYear ||
                (year === thisYear && month <= thisMonth),
        );
    // The viewed year is always one of the choices.
    const years = [
        ...new Set([
            year,
            ...Array.from({ length: 12 }, (_, i) => thisYear + 1 - i),
        ]),
    ].sort((a, b) => b - a);

    const yearLink = (to: number, label: string, icon: React.ReactNode) => (
        <Button asChild variant="outline" size="icon">
            <Link href={`/admin/finance?year=${to}`} aria-label={label}>
                {icon}
            </Link>
        </Button>
    );

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: t("added"), saved: t("saved") }}
                />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={canManage ? t("intro") : t("introReadOnly")}
            />
            <DataTableCard
                headingId="finance-reports"
                title={t("listTitle", { year: String(year) })}
                count={data.length}
                tools={
                    <nav aria-label={t("yearNav")} className="flex gap-2">
                        {yearLink(
                            year - 1,
                            t("previousYear", { year: String(year - 1) }),
                            <ChevronLeft aria-hidden />,
                        )}
                        {yearLink(
                            year + 1,
                            t("nextYear", { year: String(year + 1) }),
                            <ChevronRight aria-hidden />,
                        )}
                    </nav>
                }
                actions={
                    canManage && (
                        <ReportDialog
                            key={year}
                            years={years}
                            months={monthNames}
                            defaults={{
                                month: String(
                                    year === thisYear ? thisMonth : 1,
                                ),
                                year: String(year),
                                title: "",
                                note: "",
                            }}
                        />
                    )
                }
                empty={
                    months.length === 0 ? (
                        <p className="text-ink-muted border-line border-t p-4 md:px-6">
                            {t("noneYet")}
                        </p>
                    ) : undefined
                }
                cards={
                    <ul className="divide-line border-line divide-y border-t">
                        {months.map(({ month, reports }) => (
                            <li
                                key={month}
                                data-month={month}
                                className="flex flex-col gap-2 p-4 md:flex-row md:gap-6 md:px-6"
                            >
                                <h3
                                    id={`month-${month}`}
                                    className="text-heading pt-1 font-semibold first-letter:uppercase md:w-32 md:shrink-0"
                                >
                                    {monthNames[month - 1]}
                                </h3>
                                {reports.length === 0 ? (
                                    <p className="text-ink-muted pt-1 text-sm">
                                        {t("noFile")}
                                    </p>
                                ) : (
                                    <ul
                                        aria-labelledby={`month-${month}`}
                                        className="flex min-w-0 flex-1 flex-col gap-4"
                                    >
                                        {reports.map((r) => (
                                            <li
                                                key={r.id}
                                                data-report
                                                className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                                            >
                                                <div className="flex min-w-0 gap-3">
                                                    <FileText
                                                        aria-hidden
                                                        className="text-ink-muted mt-1 size-5 shrink-0"
                                                    />
                                                    <div className="flex min-w-0 flex-col gap-1">
                                                        <p className="text-ink font-medium break-words">
                                                            {r.title}
                                                        </p>
                                                        {r.note && (
                                                            <p className="text-ink text-sm break-words whitespace-pre-line">
                                                                {r.note}
                                                            </p>
                                                        )}
                                                        <p className="text-ink-muted text-sm">
                                                            {[
                                                                `${r.file_name.split(".").pop()?.toUpperCase()} · ${fileSize(r.file_size, locale)}`,
                                                                r.created_by &&
                                                                    names.get(
                                                                        r.created_by,
                                                                    ),
                                                                formatMoment(
                                                                    r.created_at,
                                                                    locale,
                                                                ),
                                                            ]
                                                                .filter(Boolean)
                                                                .join(" · ")}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-1">
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="sm"
                                                    >
                                                        <a
                                                            href={`/admin/finance/${r.id}/file`}
                                                            aria-label={t(
                                                                "downloadLabel",
                                                                {
                                                                    title: r.title,
                                                                },
                                                            )}
                                                        >
                                                            <Download
                                                                aria-hidden
                                                            />
                                                            {t("download")}
                                                        </a>
                                                    </Button>
                                                    {canManage && (
                                                        <>
                                                            <ReportDialog
                                                                report={{
                                                                    id: r.id,
                                                                }}
                                                                label={t(
                                                                    "editLabel",
                                                                    {
                                                                        title: r.title,
                                                                    },
                                                                )}
                                                                years={years}
                                                                months={
                                                                    monthNames
                                                                }
                                                                defaults={{
                                                                    month: String(
                                                                        month,
                                                                    ),
                                                                    year: String(
                                                                        year,
                                                                    ),
                                                                    title: r.title,
                                                                    note:
                                                                        r.note ??
                                                                        "",
                                                                }}
                                                            />
                                                            <ConfirmDelete
                                                                action={deleteReport.bind(
                                                                    null,
                                                                    r.id,
                                                                )}
                                                                buttonLabel={t(
                                                                    "delete",
                                                                )}
                                                                label={t(
                                                                    "deleteLabel",
                                                                    {
                                                                        title: r.title,
                                                                    },
                                                                )}
                                                                title={t(
                                                                    "deleteTitle",
                                                                    {
                                                                        title: r.title,
                                                                    },
                                                                )}
                                                                text={t(
                                                                    "deleteText",
                                                                )}
                                                                confirm={t(
                                                                    "delete",
                                                                )}
                                                                cancel={t(
                                                                    "cancel",
                                                                )}
                                                                errors={{
                                                                    notFound:
                                                                        t(
                                                                            "errors.notFound",
                                                                        ),
                                                                    failed: t(
                                                                        "errors.failed",
                                                                    ),
                                                                }}
                                                            />
                                                        </>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                }
            />
        </div>
    );
}
