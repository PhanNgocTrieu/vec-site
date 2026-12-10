import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * One person's record for a data request (004 US8 / T016, plan D13): the record, its
 * household, groups, milestones and board terms, with names in both languages. Never the
 * pastoral notes. Read as the signed-in user (members.erase holders also read members),
 * so RLS still applies. Null when the person does not exist or cannot be read.
 */
export async function exportPerson(personId: string) {
    const supabase = await createClient();
    const { data: person, error } = await supabase
        .from("people")
        .select(
            "id, full_name, other_name, gender, birth_date, phone, email, address, faith, activity, note, consent_on, household_id, household_relation, created_at, updated_at",
        )
        .eq("id", personId)
        .maybeSingle();
    if (error) throw error;
    if (!person) return null;

    const [household, groups, milestones, terms] = await Promise.all([
        person.household_id
            ? supabase
                  .from("households")
                  .select("name, address")
                  .eq("id", person.household_id)
                  .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
        supabase
            .from("group_members")
            .select(
                "role, started_on, ended_on, groups(kind, name_en, name_vi)",
            )
            .eq("person_id", personId)
            .order("started_on"),
        supabase
            .from("milestones")
            .select(
                "occurred_on, precision, note, type_code, milestone_types(name_en, name_vi)",
            )
            .eq("person_id", personId)
            .order("occurred_on"),
        supabase
            .from("board_terms")
            .select(
                "started_on, ended_on, board_roles(name_en, name_vi, boards(name_en, name_vi))",
            )
            .eq("person_id", personId)
            .order("started_on"),
    ]);
    for (const r of [household, groups, milestones, terms])
        if (r.error) throw r.error;

    return {
        format: "vision-english-church/person-export/v1",
        exported_at: new Date().toISOString(),
        person: {
            full_name: person.full_name,
            other_name: person.other_name,
            gender: person.gender,
            birth_date: person.birth_date,
            phone: person.phone,
            email: person.email,
            address: person.address,
            faith: person.faith,
            activity: person.activity,
            note: person.note,
            consent_on: person.consent_on,
            created_at: person.created_at,
            updated_at: person.updated_at,
        },
        household: household.data
            ? {
                  name: household.data.name,
                  address: household.data.address,
                  relation: person.household_relation,
              }
            : null,
        groups: (groups.data ?? []).map((g) => ({
            kind: g.groups?.kind ?? null,
            name_en: g.groups?.name_en ?? null,
            name_vi: g.groups?.name_vi ?? null,
            role: g.role,
            started_on: g.started_on,
            ended_on: g.ended_on,
        })),
        milestones: (milestones.data ?? []).map((m) => ({
            type: m.type_code,
            name_en: m.milestone_types?.name_en ?? null,
            name_vi: m.milestone_types?.name_vi ?? null,
            occurred_on: m.occurred_on,
            precision: m.precision,
            note: m.note,
        })),
        board_terms: (terms.data ?? []).map((t) => ({
            board_en: t.board_roles?.boards?.name_en ?? null,
            board_vi: t.board_roles?.boards?.name_vi ?? null,
            role_en: t.board_roles?.name_en ?? null,
            role_vi: t.board_roles?.name_vi ?? null,
            started_on: t.started_on,
            ended_on: t.ended_on,
        })),
    };
}
