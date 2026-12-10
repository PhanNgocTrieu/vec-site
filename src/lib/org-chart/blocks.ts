import type { createClient } from "@/lib/supabase/server";

/** The six fixed blocks of the org chart, in display order (plan D28). */
export const ORG_CHART_BLOCKS = [
    "head_unit",
    "core_team",
    "departments",
    "cell_groups",
    "assembly",
    "system_admin",
] as const;
export type OrgChartBlock = (typeof ORG_CHART_BLOCKS)[number];

export type BlockDescription = {
    descriptionEn: string | null;
    descriptionVi: string | null;
};

/** The job description of each block (org_chart_blocks; RLS: org_chart.view). */
export async function orgChartBlocks(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<Map<OrgChartBlock, BlockDescription>> {
    const { data, error } = await supabase
        .from("org_chart_blocks")
        .select("code, description_en, description_vi");
    if (error) throw error;
    return new Map(
        data.map((b) => [
            b.code as OrgChartBlock,
            {
                descriptionEn: b.description_en,
                descriptionVi: b.description_vi,
            },
        ]),
    );
}
