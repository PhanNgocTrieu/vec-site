import writeExcelFile from "write-excel-file/node";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import {
    MEMBER_EXPORT_COLUMNS,
    MEMBERS_SHEET,
    memberSheetColumns,
    membersSheet,
    type ExportedMember,
} from "@/lib/members/export";
import { createClient } from "@/lib/supabase/server";

const BATCH = 1000;

/**
 * Every member as an Excel file that `pnpm import:members` can read again (spec decision
 * 62). members.manage only: the whole list with contact details leaves the system. Never
 * cached.
 */
export async function GET() {
    const check = await checkPermission("members.manage");
    if (!check.ok) return deniedResponse(check.status);

    const supabase = await createClient();
    const people: ExportedMember[] = [];
    for (let from = 0; ; from += BATCH) {
        const { data, error } = await supabase
            .from("people")
            .select(MEMBER_EXPORT_COLUMNS)
            .order("full_name")
            .order("id")
            .range(from, from + BATCH - 1);
        if (error) throw error;
        people.push(...data);
        if (data.length < BATCH) break;
    }

    const file = await writeExcelFile(membersSheet(people), {
        sheet: MEMBERS_SHEET,
        columns: memberSheetColumns,
        stickyRowsCount: 1,
    }).toBuffer();
    return new Response(new Uint8Array(file), {
        headers: {
            "Content-Type":
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="tin-huu-${todayInVietnam()}.xlsx"`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
