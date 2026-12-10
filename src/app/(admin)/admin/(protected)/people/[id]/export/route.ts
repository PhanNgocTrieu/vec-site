import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { exportPerson } from "@/lib/members/export-person";

/**
 * A person's record as a JSON download, for a data request before erasing (004 T016,
 * plan D13). members.erase only; never cached. The file name carries the record id, not
 * the person's name.
 */
export async function GET(
    _request: Request,
    { params }: RouteContext<"/admin/people/[id]/export">,
) {
    const check = await checkPermission("members.erase");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
        return new Response("Not found", { status: 404 });
    const data = await exportPerson(id);
    if (!data) return new Response("Not found", { status: 404 });
    return new Response(JSON.stringify(data, null, 2), {
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="person-${id}.json"`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
