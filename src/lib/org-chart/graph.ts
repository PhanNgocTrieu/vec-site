import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { layoutOrgChart, type ChartInput, type ChartLayout } from "./layout";
import { renderOrgChartSvg } from "./svg";

const named = {
    name_en: z.string().nullable(),
    name_vi: z.string().nullable(),
};
/** The jsonb returned by org_chart_graph() (migration 20261208100000). */
const graphSchema = z.object({
    boards: z.array(
        z.object({
            id: z.string(),
            ...named,
            people: z.array(
                z.object({
                    person_id: z.string(),
                    full_name: z.string(),
                    reports_to: z.string().nullable(),
                    roles: z.array(
                        z.object({ ...named, started_on: z.string() }),
                    ),
                }),
            ),
        }),
    ),
    groups: z.array(
        z.object({
            id: z.string(),
            kind: z.enum(["ministry", "small_group"]),
            ...named,
            reports_to: z.string().nullable(),
            leads: z.array(z.string()),
            deputies: z.array(z.string()),
        }),
    ),
    assembly: z.number(),
    system_admins: z.array(z.string()),
});

/**
 * The drawn org chart for the signed-in reader, in their language: org_chart_graph()
 * (checks org_chart.view in the database), laid out and rendered as SVG. Built on every
 * request, so it always shows the current data (spec v1.2 US6). `input` is the same data
 * in the reader's language, for the text beside the chart (v1.5).
 */
export async function orgChartSvg(): Promise<{
    svg: string;
    layout: ChartLayout;
    input: ChartInput;
}> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("org_chart_graph");
    if (error) throw error;
    const graph = graphSchema.parse(data);
    const locale = await getLocale();
    const t = await getTranslations("OrgChart");
    const name = (row: { name_en: string | null; name_vi: string | null }) =>
        (locale === "vi"
            ? (row.name_vi ?? row.name_en)
            : (row.name_en ?? row.name_vi)) ?? "";

    const input: ChartInput = {
        boards: graph.boards.map((b) => ({
            id: b.id,
            name: name(b),
            people: b.people.map((p) => ({
                id: p.person_id,
                name: p.full_name,
                role: p.roles.map(name).join(", "),
                reportsTo: p.reports_to,
            })),
        })),
        groups: graph.groups.map((g) => ({
            id: g.id,
            kind: g.kind,
            name: name(g),
            leads: g.leads,
            deputies: g.deputies,
            reportsTo: g.reports_to,
        })),
        assembly: graph.assembly,
        systemAdmins: graph.system_admins,
    };
    const layout = layoutOrgChart(input, {
        ministries: t("chart.ministries"),
        smallGroups: t("chart.smallGroups"),
        leads: (names) => t("chart.leads", { names }),
        deputies: (names) => t("chart.deputies", { names }),
        noLead: t("chart.noLead"),
        assembly: (count) => t("chart.assembly", { count }),
        systemAdmin: t("blocks.system_admin"),
        nobody: t("chart.nobody"),
    });
    const svg = renderOrgChartSvg(layout, {
        title: t("title"),
        description: t("chart.description"),
    });
    return { svg, layout, input };
}
