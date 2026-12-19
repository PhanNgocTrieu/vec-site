import "server-only";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const DOCUMENT_COLUMNS =
    "id, part, type_id, title, description, document_date, group_id, file_name, file_size, created_at, groups(name_en, name_vi), document_types(name_en, name_vi)";

export const pickName = (
    g: { name_en: string | null; name_vi: string | null },
    locale: string,
) => (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ?? "";

export type DocumentTypeChoice = {
    value: string;
    part: "church" | "record";
    label: string;
};

/** The document types (categories) of both parts, in their order. */
export async function documentTypeChoices(
    supabase: Supabase,
    locale: string,
): Promise<DocumentTypeChoice[]> {
    const { data, error } = await supabase
        .from("document_types")
        .select("id, part, name_en, name_vi")
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    return data.map((t) => ({
        value: t.id,
        part: t.part as "church" | "record",
        label: pickName(t, locale),
    }));
}

/** Departments and cell groups in use, for the "related to" menu. */
export async function documentGroups(supabase: Supabase, locale: string) {
    const t = await getTranslations("Documents");
    const { data, error } = await supabase
        .from("groups")
        .select("id, kind, name_en, name_vi")
        .is("archived_at", null);
    if (error) throw error;
    return data
        .map((g) => ({
            value: g.id,
            label: `${pickName(g, locale)} · ${t(`groupKinds.${g.kind}`)}`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** "2.4 MB", "830 KB". */
export function fileSize(bytes: number, locale: string): string {
    const format = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-GB", {
        maximumFractionDigits: 1,
    });
    return bytes >= 1024 * 1024
        ? `${format.format(bytes / 1024 / 1024)} MB`
        : `${format.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
}
