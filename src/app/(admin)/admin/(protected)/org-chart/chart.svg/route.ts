import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { orgChartSvg } from "@/lib/org-chart/graph";

/**
 * The org chart as an image (004 spec v1.2 US6, plan D22): shown on phones, opened full
 * size to zoom. Built from the current data on every request, never cached.
 */
export async function GET() {
    const check = await checkPermission("org_chart.view");
    if (!check.ok) return deniedResponse(check.status);
    const { svg } = await orgChartSvg();
    return new Response(svg, {
        headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "private, no-store",
            // The image never runs scripts or loads anything else.
            "Content-Security-Policy":
                "default-src 'none'; style-src 'unsafe-inline'",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
