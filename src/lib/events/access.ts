import "server-only";

import { can } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Which events a user manages (005 plan D16), as can_manage_event_as() decides it in the
 * database: the Secretary every event, Media public events, a group lead or deputy the
 * internal events of their groups. For menus and forms; the database checks every write.
 */
export type EventScope = {
    all: boolean;
    public: boolean;
    groups: { id: string; nameEn: string | null; nameVi: string | null }[];
};

export async function eventScope(user: CurrentUser): Promise<EventScope> {
    const all = can(user, "events.manage_all");
    const supabase = await createClient();
    if (all) {
        const { data, error } = await supabase
            .from("groups")
            .select("id, name_en, name_vi")
            .is("archived_at", null)
            .order("name_en");
        if (error) throw error;
        return {
            all,
            public: true,
            groups: data.map((g) => ({
                id: g.id,
                nameEn: g.name_en,
                nameVi: g.name_vi,
            })),
        };
    }
    const { data, error } = await supabase.rpc("my_roll_groups");
    if (error) throw error;
    return {
        all,
        public: can(user, "events.manage_public"),
        groups: data.map((g) => ({
            id: g.group_id,
            nameEn: g.name_en,
            nameVi: g.name_vi,
        })),
    };
}

export const managesAnyEvent = (s: EventScope) =>
    s.all || s.public || s.groups.length > 0;

/** Whether this scope manages an event, as can_manage_event_as() does. */
export const managesEvent = (
    s: EventScope,
    e: { is_public: boolean; group_id: string | null },
) =>
    s.all ||
    (e.is_public && s.public) ||
    (!e.is_public &&
        e.group_id !== null &&
        s.groups.some((g) => g.id === e.group_id));
