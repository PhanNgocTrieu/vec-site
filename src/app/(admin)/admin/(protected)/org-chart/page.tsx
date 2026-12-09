import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { orgChartSvg } from "@/lib/org-chart/graph";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };
type Entry = Named & { kind: string; started_on: string };

/**
 * The org chart (004 US6) for everyone with org_chart.view. On top, the drawn chart
 * (spec v1.2: tiers and reporting lines; inline on wide screens, an image to open full
 * size on phones). Below, the same as text: boards, who holds which role (manual terms,
 * plus group leads and deputies when a board includes them) and since when, and each
 * board's term history. Read through org_chart_graph(), org_chart() and
 * org_chart_history(): names and roles only, never contact details.
 */
export default async function OrgChartPage() {
    const user = await requirePermission("org_chart.view");
    const t = await getTranslations("OrgChart");
    const locale = await getLocale();
    const format = await getFormatter();
    const name = (row: Named) =>
        (locale === "vi"
            ? (row.name_vi ?? row.name_en)
            : (row.name_en ?? row.name_vi)) ?? "";
    const date = (value: string) =>
        // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
        format.dateTime(new Date(`${value}T12:00:00Z`), {
            dateStyle: "medium",
        });
    const roleName = (e: { kind: string } & Named) =>
        e.kind === "group_lead"
            ? t("groupLead", { group: name(e) })
            : e.kind === "group_deputy"
              ? t("groupDeputy", { group: name(e) })
              : name(e);

    const chart = await orgChartSvg();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("org_chart");
    if (error) throw error;
    // Rows come ordered by board, then role: keep that order.
    const boards = new Map<
        string,
        Named & { people: { fullName: string; roles: Entry[] }[] }
    >();
    for (const row of data) {
        const board = boards.get(row.board_id) ?? {
            name_en: row.board_name_en,
            name_vi: row.board_name_vi,
            people: [],
        };
        board.people.push({
            fullName: row.full_name,
            roles: row.roles as Entry[],
        });
        boards.set(row.board_id, board);
    }
    const histories = await Promise.all(
        [...boards.keys()].map(async (id) => {
            const { data: rows, error: e } = await supabase.rpc(
                "org_chart_history",
                { p_board_id: id },
            );
            if (e) throw e;
            return [id, rows] as const;
        }),
    );
    const history = new Map(histories);

    return (
        <section className="flex flex-col gap-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                        {t("title")}
                    </h1>
                    <p className="text-muted-foreground max-w-prose text-sm">
                        {t("intro")}
                    </p>
                </div>
                {can(user, "org_chart.manage") && (
                    <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="h-10 px-4"
                    >
                        <Link href="/admin/org-chart/manage">
                            {t("manageButton")}
                        </Link>
                    </Button>
                )}
            </div>

            <figure className="flex flex-col gap-2">
                {/* Wide screens: the chart in the page, scaled to fit. Built by
                    renderOrgChartSvg(), every text from the database escaped. */}
                <div
                    data-chart
                    className="hidden rounded-lg border md:block [&>svg]:h-auto [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: chart.svg }}
                />
                {/* Phones: an image; open it full size to zoom. */}
                <a
                    href="/admin/org-chart/chart.svg"
                    target="_blank"
                    className="block rounded-lg border md:hidden"
                >
                    <Image
                        src="/admin/org-chart/chart.svg"
                        alt={t("chart.imageAlt")}
                        width={Math.round(chart.layout.width)}
                        height={Math.round(chart.layout.height)}
                        unoptimized
                        loading="eager"
                        className="h-auto w-full"
                    />
                </a>
                <figcaption className="text-muted-foreground text-sm">
                    <span className="md:hidden">{t("chart.tapToOpen")} </span>
                    {t("chart.textBelow")}
                </figcaption>
            </figure>

            {boards.size === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {t("empty")}
                </p>
            ) : (
                [...boards].map(([id, board]) => (
                    <section
                        key={id}
                        aria-labelledby={`board-${id}`}
                        data-board
                        className="flex flex-col gap-3"
                    >
                        <h2
                            id={`board-${id}`}
                            className="text-lg font-semibold"
                        >
                            {name(board)}
                        </h2>
                        <ul className="flex flex-col divide-y rounded-lg border">
                            {board.people.map((p, i) => (
                                <li
                                    key={i}
                                    data-holder
                                    className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-baseline sm:justify-between"
                                >
                                    <span className="font-medium">
                                        {p.fullName}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {p.roles
                                            .map((r) =>
                                                t("roleSince", {
                                                    role: roleName(r),
                                                    date: date(r.started_on),
                                                }),
                                            )
                                            .join("; ")}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <details className="text-sm">
                            <summary className="text-brand-gold-text cursor-pointer font-medium underline underline-offset-4">
                                {t("history")}
                            </summary>
                            <ul
                                aria-label={t("historyOf", {
                                    board: name(board),
                                })}
                                className="mt-2 flex flex-col gap-1"
                            >
                                {(history.get(id) ?? []).map((h, i) => (
                                    <li key={i} data-term>
                                        {h.full_name}
                                        <span className="text-muted-foreground">
                                            {" · "}
                                            {roleName(h)}
                                            {" · "}
                                            {h.ended_on
                                                ? t("period", {
                                                      from: date(h.started_on),
                                                      to: date(h.ended_on),
                                                  })
                                                : t("since", {
                                                      date: date(h.started_on),
                                                  })}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    </section>
                ))
            )}
        </section>
    );
}
