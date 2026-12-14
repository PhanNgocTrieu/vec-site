import { getLocale, getTranslations } from "next-intl/server";
import writeExcelFile from "write-excel-file/node";
import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { eventScope, managesEvent } from "@/lib/events/access";
import { registrationColumns, registrationsSheet } from "@/lib/events/export";
import { formatEventTime } from "@/lib/events/time";
import { formatMoment } from "@/lib/finance/format";
import { createClient } from "@/lib/supabase/server";
import {
    EVENT_COLUMNS,
    eventTitle,
    questionsOf,
    type EventRow,
} from "../../data";

/**
 * The Excel file of an event's registrations (005 US4), for whoever manages the event
 * (plan D16; RLS reads only theirs). Never cached.
 */
export async function GET(
    _request: Request,
    { params }: RouteContext<"/admin/events/[id]/export">,
) {
    const check = await checkPermission("admin.access");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) return deniedResponse(403);

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    const event = data as EventRow | null;
    if (!event || !managesEvent(await eventScope(check.user), event))
        return deniedResponse(403);
    const { data: regs, error: regsError } = await supabase
        .from("event_registrations")
        .select(
            "full_name, email, phone, guests, answers, status, attended_at, created_at",
        )
        .eq("event_id", id)
        .order("created_at");
    if (regsError) throw regsError;

    const locale = await getLocale();
    const t = await getTranslations("Events.registrations");
    const brand = await getTranslations("Brand");
    const title = eventTitle(event, locale);
    const questions = questionsOf(event).map((q) => ({
        id: q.id,
        label:
            (locale === "vi"
                ? q.labelVi || q.labelEn
                : q.labelEn || q.labelVi) ?? "",
    }));
    const c = t.raw("columns") as Record<string, string>;
    const sheet = writeExcelFile(
        registrationsSheet(
            regs.map((r) => ({
                name: r.full_name ?? t("purged"),
                email: r.email,
                phone: r.phone,
                guests: r.guests,
                status: t(`status.${r.status}`),
                attended: r.attended_at !== null,
                registeredAt: formatEventTime(r.created_at, locale),
                answers: (r.answers ?? {}) as Record<string, string>,
            })),
            {
                church: brand("name"),
                title: t("file.title", {
                    title,
                    when: formatEventTime(event.starts_at, locale),
                }),
                exportedAt: t("file.exportedAt", {
                    time: formatMoment(new Date().toISOString(), locale),
                }),
                exportedBy: t("file.exportedBy", {
                    name: check.user.profile?.full_name ?? "",
                }),
            },
            questions,
            {
                name: c.name,
                email: c.email,
                phone: c.phone,
                guests: c.guests,
                status: c.status,
                attended: c.attended,
                registeredAt: c.registeredAt,
                yes: t("yes"),
                no: t("no"),
                none: t("none"),
            },
        ),
        {
            sheet: t("file.sheet"),
            columns: registrationColumns(questions.length),
        },
    );
    const buffer = await sheet.toBuffer();

    const name = `${t("file.name", { slug: event.slug })}.xlsx`;
    const ascii = name.replace(/[^A-Za-z0-9.-]+/g, "-");
    return new Response(new Uint8Array(buffer), {
        headers: {
            "Content-Type":
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
