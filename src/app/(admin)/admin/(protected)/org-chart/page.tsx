import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { orgChartSvg } from "@/lib/org-chart/graph";
import { ORG_COLOURS } from "@/lib/org-chart/layout";
import {
    ORG_CHART_BLOCKS,
    orgChartBlocks,
    type OrgChartBlock,
} from "@/lib/org-chart/blocks";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("title") };
}

type Holder = { key: string; name: string; detail?: string; colour?: number };

/** A small square in a palette colour (the token, never a raw value); decorative. */
function Swatch({ colour }: { colour?: number }) {
    return (
        <span
            aria-hidden
            className="inline-block size-3 shrink-0 rounded-sm border"
            style={
                colour === undefined
                    ? undefined
                    : {
                          backgroundColor: `var(--org-${(colour % ORG_COLOURS) + 1})`,
                      }
            }
        />
    );
}

/**
 * The org chart (004 US6) for everyone with org_chart.view. Since v1.5 (plan D28) only
 * the drawn chart (no lines: colours show who reports to whom; inline on wide screens, an
 * image to open full size on phones) and, for each of its six blocks, its job description
 * and who is in it. Start dates and term history are on the managing page. Read through
 * org_chart_graph() and org_chart_blocks: names and roles only, never contact details.
 */
export default async function OrgChartPage() {
    const user = await requirePermission("org_chart.view");
    const t = await getTranslations("OrgChart");
    const locale = await getLocale();

    const supabase = await createClient();
    const [chart, blocks] = await Promise.all([
        orgChartSvg(),
        orgChartBlocks(supabase),
    ]);
    const { input, layout } = chart;
    const colourOf = new Map(
        layout.boxes
            .filter((b) => b.kind === "person" && b.colour !== undefined)
            .map((b) => [b.id.split(":").at(-1)!, b.colour!]),
    );
    const people = (boards: typeof input.boards): Holder[] =>
        boards.flatMap((b) =>
            b.people.map((p) => ({
                key: `${b.id}:${p.id}`,
                name: p.name,
                detail: p.role,
                colour: colourOf.get(p.id),
            })),
        );
    const groups = (kind: "ministry" | "small_group"): Holder[] =>
        input.groups
            .filter((g) => g.kind === kind)
            .map((g) => ({
                key: g.id,
                name: g.name,
                detail: [
                    g.leads.length
                        ? t("chart.leads", { names: g.leads.join(", ") })
                        : t("chart.noLead"),
                    g.deputies.length &&
                        t("chart.deputies", { names: g.deputies.join(", ") }),
                ]
                    .filter(Boolean)
                    .join(" · "),
                colour: g.reportsTo ? colourOf.get(g.reportsTo) : undefined,
            }));
    // The first board is the Head Unit, the others the Core Team (the chart's tiers).
    const holders: Record<OrgChartBlock, Holder[]> = {
        head_unit: people(input.boards.slice(0, 1)),
        core_team: people(input.boards.slice(1)),
        departments: groups("ministry"),
        cell_groups: groups("small_group"),
        assembly: [],
        system_admin: input.systemAdmins.map((name, i) => ({
            key: String(i),
            name,
        })),
    };
    const description = (code: OrgChartBlock) => {
        const b = blocks.get(code);
        return (
            (locale === "vi"
                ? (b?.descriptionVi ?? b?.descriptionEn)
                : (b?.descriptionEn ?? b?.descriptionVi)) ?? null
        );
    };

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
                        width={Math.round(layout.width)}
                        height={Math.round(layout.height)}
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

            <section aria-labelledby="blocks" className="flex flex-col gap-4">
                <h2 id="blocks" className="text-lg font-semibold">
                    {t("blocksTitle")}
                </h2>
                {ORG_CHART_BLOCKS.map((code) => (
                    <section
                        key={code}
                        aria-labelledby={`block-${code}`}
                        data-block={code}
                        className="flex flex-col gap-2 rounded-lg border p-4"
                    >
                        <h3 id={`block-${code}`} className="font-semibold">
                            {t(`blocks.${code}`)}
                        </h3>
                        <p
                            data-description
                            className="max-w-prose text-sm whitespace-pre-line"
                        >
                            {description(code) ?? (
                                <span className="text-muted-foreground">
                                    {t("noDescription")}
                                </span>
                            )}
                        </p>
                        {code === "assembly" ? (
                            <p className="text-muted-foreground text-sm">
                                {t("chart.assembly", {
                                    count: input.assembly,
                                })}
                            </p>
                        ) : holders[code].length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                {t("chart.nobody")}
                            </p>
                        ) : (
                            <ul className="flex flex-col gap-1 text-sm">
                                {holders[code].map((h) => (
                                    <li
                                        key={h.key}
                                        data-holder
                                        data-colour={
                                            h.colour === undefined
                                                ? ""
                                                : h.colour + 1
                                        }
                                        className="flex items-baseline gap-2"
                                    >
                                        <Swatch colour={h.colour} />
                                        <span>
                                            <span className="font-medium">
                                                {h.name}
                                            </span>
                                            {h.detail && (
                                                <span className="text-muted-foreground">
                                                    {" · "}
                                                    {h.detail}
                                                </span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                ))}
            </section>
        </section>
    );
}
