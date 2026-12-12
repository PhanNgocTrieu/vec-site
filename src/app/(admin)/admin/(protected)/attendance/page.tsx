import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    editState,
    isDay,
    sundayOnOrBefore,
    vietnamToday,
} from "@/lib/attendance/dates";
import { can, FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { formatDay } from "@/lib/finance/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
    groupKindOf,
    MEETING_KINDS,
    type MeetingKind,
} from "@/lib/validation/attendance";
import { RollList } from "./RollList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Attendance");
    return { title: t("title") };
}

const one = (v: string | string[] | undefined) =>
    typeof v === "string" ? v : undefined;

/**
 * Taking attendance, phone first (005 US1; the lead's part of US2). The lead or deputy
 * picks the kind of meeting, their group and the day, then taps who came. Only groups
 * they lead are offered; the database checks every tap (plan D5). The Secretary
 * (attendance.record_sunday) also marks and corrects every cell group's Sunday roll
 * (spec v0.9, plan D19).
 */
export default async function AttendancePage({
    searchParams,
}: PageProps<"/admin/attendance">) {
    const user = await requireActiveUser();
    const t = await getTranslations("Attendance");
    const locale = await getLocale();
    const params = await searchParams;
    const supabase = await createClient();
    const recordsSunday = can(user, "attendance.record_sunday");

    const [{ data: groups, error }, { data: cellGroups, error: cellError }] =
        await Promise.all([
            supabase.rpc("my_roll_groups"),
            recordsSunday
                ? supabase
                      .from("groups")
                      .select("id, name_en, name_vi")
                      .eq("kind", "small_group")
                      .is("archived_at", null)
                : Promise.resolve({ data: [], error: null }),
        ]);
    if (error) throw error;
    if (cellError) throw cellError;
    if (!groups.length && !cellGroups.length) redirect(FORBIDDEN_PATH);

    const today = vietnamToday();
    const kinds = MEETING_KINDS.filter(
        (k) =>
            (k === "sunday" && cellGroups.length > 0) ||
            groups.some((g) => g.kind === groupKindOf(k)),
    );
    const askedKind = one(params.kind) as MeetingKind | undefined;
    const kind: MeetingKind =
        askedKind && kinds.includes(askedKind)
            ? askedKind
            : kinds.includes("sunday") && sundayOnOrBefore(today) === today
              ? "sunday"
              : (kinds.find((k) => k !== "sunday") ?? kinds[0]);
    const led = groups.filter((g) => g.kind === groupKindOf(kind));
    const byName = (
        a: { name_en: string | null },
        b: { name_en: string | null },
    ) => (a.name_en ?? "").localeCompare(b.name_en ?? "");
    // The Secretary's Sunday: every cell group, the ones they lead included.
    const choices =
        kind === "sunday" && recordsSunday
            ? cellGroups
                  .map((g) => ({
                      group_id: g.id,
                      name_en: g.name_en,
                      name_vi: g.name_vi,
                  }))
                  .sort(byName)
            : led;
    const group =
        choices.find((g) => g.group_id === one(params.group)) ?? choices[0];
    const askedDate = one(params.date);
    let date = isDay(askedDate)
        ? askedDate
        : kind === "sunday"
          ? sundayOnOrBefore(today)
          : today;
    if (kind === "sunday") date = sundayOnOrBefore(date);

    const [
        { data: settings, error: settingsError },
        { data: roll, error: rollError },
    ] = await Promise.all([
        supabase.from("attendance_settings").select("start_date").single(),
        supabase.rpc("attendance_roll", {
            p_kind: kind,
            p_group_id: group.group_id,
            p_date: date,
        }),
    ]);
    if (settingsError) throw settingsError;
    if (rollError) throw rollError;
    const state = editState(date, today, settings.start_date);
    const groupName = (g: { name_en: string | null; name_vi: string | null }) =>
        (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ??
        "";
    const href = (k: MeetingKind) => `/admin/attendance?kind=${k}`;

    return (
        <div className="flex flex-col gap-5">
            <PageHeader title={t("title")} description={t("intro")} />

            <nav aria-label={t("kindLabel")} className="flex flex-wrap gap-2">
                {kinds.map((k) => (
                    <Link
                        key={k}
                        href={href(k)}
                        aria-current={k === kind ? "page" : undefined}
                        className={cn(
                            "border-line rounded-full border px-4 py-2.5 text-sm font-semibold",
                            k === kind
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-surface hover:bg-surface-muted",
                        )}
                    >
                        {t(`kinds.${k}`)}
                    </Link>
                ))}
            </nav>

            <form
                method="get"
                aria-label={t("pickerLabel")}
                className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-end gap-3 border p-4"
            >
                <input type="hidden" name="kind" value={kind} />
                {choices.length > 1 && (
                    <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                        <Label htmlFor="attendance-group">{t("group")}</Label>
                        <select
                            id="attendance-group"
                            name="group"
                            defaultValue={group.group_id}
                            className={cn(NATIVE_FIELD, "h-12 w-full")}
                        >
                            {choices.map((g) => (
                                <option key={g.group_id} value={g.group_id}>
                                    {groupName(g)}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
                {choices.length === 1 && (
                    <input type="hidden" name="group" value={group.group_id} />
                )}
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="attendance-date">{t("date")}</Label>
                    <input
                        id="attendance-date"
                        type="date"
                        name="date"
                        defaultValue={date}
                        max={today}
                        className={cn(NATIVE_FIELD, "h-12")}
                    />
                </div>
                <Button type="submit" variant="outline" className="h-12 px-5">
                    {t("show")}
                </Button>
            </form>

            <section
                aria-labelledby="roll-heading"
                className="flex flex-col gap-3"
            >
                <div>
                    <h2
                        id="roll-heading"
                        className="font-heading text-heading text-xl font-semibold"
                    >
                        {groupName(group)}
                    </h2>
                    <p className="text-muted-foreground text-sm">
                        {t(`kinds.${kind}`)} · {formatDay(date, locale)}
                        {kind === "sunday" &&
                            ` · ${t(recordsSunday ? "sundayHintSecretary" : "sundayHint")}`}
                    </p>
                </div>
                {roll.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title={t("empty.title")}
                        body={t("empty.body")}
                        headingLevel="h3"
                        action={
                            <Button asChild variant="outline">
                                <Link
                                    href={
                                        groups.some(
                                            (g) =>
                                                g.group_id === group.group_id,
                                        )
                                            ? `/admin/my-groups/${group.group_id}`
                                            : `/admin/groups/${group.group_id}`
                                    }
                                >
                                    {t("empty.action")}
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <RollList
                        // A fresh list after a refresh (a visitor added, "nobody came").
                        key={`${kind}:${group.group_id}:${date}:${roll
                            .map((p) => `${p.person_id}${p.present ? 1 : 0}`)
                            .join()}`}
                        roll={{ kind, groupId: group.group_id, date }}
                        state={state}
                        startDate={formatDay(settings.start_date, locale)}
                        taken={roll[0].taken}
                        people={roll.map((p) => ({
                            id: p.person_id,
                            name: p.full_name,
                            role: p.role as "lead" | "deputy" | "member" | null,
                            isMember: p.is_member,
                            present: p.present,
                        }))}
                    />
                )}
            </section>
        </div>
    );
}
