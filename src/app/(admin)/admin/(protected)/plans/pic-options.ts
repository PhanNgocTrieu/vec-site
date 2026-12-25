import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { memberChoices } from "./data";
import { groupName, type Choice, type PicOptions } from "./pic";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Departments, cell groups and active church members (RLS: groups.view, members.view). */
export async function picOptions(
    supabase: Supabase,
    locale: string,
): Promise<PicOptions> {
    const [groups, members] = await Promise.all([
        supabase
            .from("groups")
            .select("id, kind, name_en, name_vi")
            .is("archived_at", null),
        memberChoices(supabase),
    ]);
    if (groups.error) throw groups.error;
    const of = (kind: string): Choice[] =>
        groups.data
            .filter((g) => g.kind === kind)
            .map((g) => ({
                value: `g:${g.id}`,
                label: groupName(g, locale),
            }))
            .sort((a, b) => a.label.localeCompare(b.label, locale));
    return {
        departments: of("ministry"),
        cellGroups: of("small_group"),
        // A typed name must mean one record: the second of two same names gets a number.
        members: members.map((m, i) => {
            const before = members
                .slice(0, i)
                .filter((x) => x.label === m.label).length;
            return {
                value: `p:${m.value}`,
                label: before ? `${m.label} (${before + 1})` : m.label,
            };
        }),
    };
}
